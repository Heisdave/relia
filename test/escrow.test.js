const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const HOUR = 3600;
const DAY = 24 * HOUR;
const PAY = ethers.parseEther("0.05");
const HASH = ethers.keccak256(ethers.toUtf8Bytes("the delivered work"));

describe("AgentWorkEscrow", function () {
  let agentId, escrow, client, worker, stranger, noIdWorker;

  beforeEach(async function () {
    [client, worker, stranger, noIdWorker] = await ethers.getSigners();

    const Mock = await ethers.getContractFactory("MockAgentId");
    agentId = await Mock.deploy();
    await agentId.mint(worker.address); // worker holds an Agent ID

    const Escrow = await ethers.getContractFactory("AgentWorkEscrow");
    escrow = await Escrow.deploy(await agentId.getAddress());
  });

  async function fundedJob(deadlineSeconds = 3 * DAY) {
    const tx = await escrow
      .connect(client)
      .createJob(worker.address, "ipfs://job-spec", deadlineSeconds, { value: PAY });
    const receipt = await tx.wait();
    return 1n; // first job id
  }

  describe("posting a job", function () {
    it("rejects a worker who holds no Agent ID", async function () {
      await expect(
        escrow.connect(client).createJob(noIdWorker.address, "ipfs://s", 3 * DAY, { value: PAY })
      ).to.be.revertedWith("worker holds no Agent ID");
    });

    it("rejects zero payment, self-hire, and out-of-bounds deadlines", async function () {
      await expect(
        escrow.connect(client).createJob(worker.address, "ipfs://s", 3 * DAY, { value: 0 })
      ).to.be.revertedWith("job must carry payment");
      await expect(
        escrow.connect(client).createJob(client.address, "ipfs://s", 3 * DAY, { value: PAY })
      ).to.be.revertedWith("cannot hire yourself");
      await expect(
        escrow.connect(client).createJob(worker.address, "ipfs://s", 12 * HOUR, { value: PAY })
      ).to.be.revertedWith("deadline outside 24h to 7d");
      await expect(
        escrow.connect(client).createJob(worker.address, "ipfs://s", 8 * DAY, { value: PAY })
      ).to.be.revertedWith("deadline outside 24h to 7d");
    });

    it("locks the pay in the contract and records the job", async function () {
      const id = await fundedJob();
      const job = await escrow.getJob(id);
      expect(job.client).to.equal(client.address);
      expect(job.worker).to.equal(worker.address);
      expect(job.amount).to.equal(PAY);
      expect(job.status).to.equal(0n); // Funded
      expect(await ethers.provider.getBalance(await escrow.getAddress())).to.equal(PAY);
      expect(await escrow.workerCount()).to.equal(1n);
      expect(await escrow.workerAt(0)).to.equal(worker.address);
    });
  });

  describe("the full hire, release path", function () {
    it("pays the worker on release and writes the reputation record", async function () {
      const id = await fundedJob();
      await escrow.connect(worker).acceptJob(id);
      await escrow.connect(worker).deliverJob(id, "ipfs://delivered", HASH);

      await expect(escrow.connect(client).releaseJob(id)).to.changeEtherBalances(
        [worker, escrow],
        [PAY, -PAY]
      );

      const job = await escrow.getJob(id);
      expect(job.status).to.equal(3n); // Settled
      expect(job.deliveryHash).to.equal(HASH);

      const rep = await escrow.getReputation(worker.address);
      expect(rep.jobsAccepted).to.equal(1n);
      expect(rep.jobsDelivered).to.equal(1n);
      expect(rep.jobsCompleted).to.equal(1n);
      expect(rep.totalEarned).to.equal(PAY);
      expect(rep.lastSettledAt).to.be.greaterThan(0n);
    });

    it("accumulates across jobs", async function () {
      for (let i = 0; i < 2; i++) {
        const id = BigInt(i + 1);
        await fundedJob();
        await escrow.connect(worker).acceptJob(id);
        await escrow.connect(worker).deliverJob(id, "ipfs://d", HASH);
        await escrow.connect(client).releaseJob(id);
      }
      const rep = await escrow.getReputation(worker.address);
      expect(rep.jobsCompleted).to.equal(2n);
      expect(rep.totalEarned).to.equal(PAY * 2n);
    });
  });

  describe("the silent client path", function () {
    it("lets the worker claim after the fixed 48h review window", async function () {
      const id = await fundedJob();
      await escrow.connect(worker).acceptJob(id);
      await escrow.connect(worker).deliverJob(id, "ipfs://delivered", HASH);

      await expect(escrow.connect(worker).claimAfterReview(id)).to.be.revertedWith(
        "review window still open"
      );
      await time.increase(48 * HOUR + 1);
      await expect(escrow.connect(worker).claimAfterReview(id)).to.changeEtherBalance(worker, PAY);

      const rep = await escrow.getReputation(worker.address);
      expect(rep.jobsCompleted).to.equal(1n);
    });
  });

  describe("the no-delivery path", function () {
    it("refunds the client after the deadline when nothing was delivered", async function () {
      const id = await fundedJob(2 * DAY);
      await escrow.connect(worker).acceptJob(id);

      await expect(escrow.connect(client).refundExpired(id)).to.be.revertedWith(
        "deadline not reached"
      );
      await time.increase(2 * DAY + 1);
      await expect(escrow.connect(client).refundExpired(id)).to.changeEtherBalance(client, PAY);

      const rep = await escrow.getReputation(worker.address);
      expect(rep.jobsAccepted).to.equal(1n);
      expect(rep.jobsCompleted).to.equal(0n);
      expect(rep.totalEarned).to.equal(0n);
    });

    it("never refunds a delivered job", async function () {
      const id = await fundedJob(2 * DAY);
      await escrow.connect(worker).acceptJob(id);
      await escrow.connect(worker).deliverJob(id, "ipfs://delivered", HASH);
      await time.increase(3 * DAY);
      await expect(escrow.connect(client).refundExpired(id)).to.be.revertedWith(
        "job already delivered or closed"
      );
    });
  });

  describe("access control", function () {
    it("only the worker accepts and delivers, only the client releases", async function () {
      const id = await fundedJob();
      await expect(escrow.connect(stranger).acceptJob(id)).to.be.revertedWith("only the worker");
      await escrow.connect(worker).acceptJob(id);
      await expect(escrow.connect(stranger).deliverJob(id, "x", HASH)).to.be.revertedWith(
        "only the worker"
      );
      await expect(escrow.connect(client).releaseJob(id)).to.be.revertedWith("nothing delivered");
      await escrow.connect(worker).deliverJob(id, "ipfs://d", HASH);
      await expect(escrow.connect(stranger).releaseJob(id)).to.be.revertedWith("only the client");
    });

    it("rejects delivery after the deadline and a zero delivery hash", async function () {
      const id = await fundedJob(1 * DAY);
      await escrow.connect(worker).acceptJob(id);
      await expect(
        escrow.connect(worker).deliverJob(id, "x", ethers.ZeroHash)
      ).to.be.revertedWith("delivery hash is zero");
      await time.increase(1 * DAY + 1);
      await expect(escrow.connect(worker).deliverJob(id, "x", HASH)).to.be.revertedWith(
        "past the deadline"
      );
    });
  });
});
