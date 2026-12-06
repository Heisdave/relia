// Local rehearsal: deploy mock Agent ID + escrow, run one full settled job
// and leave one open job, then write web/config.js pointing at the local node.
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [client, worker] = await ethers.getSigners();

  const Mock = await ethers.getContractFactory("MockAgentId");
  const agentId = await Mock.deploy();
  await agentId.mint(worker.address);

  const Escrow = await ethers.getContractFactory("AgentWorkEscrow");
  const escrow = await Escrow.deploy(await agentId.getAddress());

  const pay = ethers.parseEther("0.05");
  const threeDays = 3 * 24 * 3600;
  const hash = ethers.keccak256(ethers.toUtf8Bytes("the delivered work"));

  // Job 1: full path, settled.
  await escrow.connect(client).createJob(worker.address, "Write the launch thread", threeDays, { value: pay });
  await escrow.connect(worker).acceptJob(1);
  await escrow.connect(worker).deliverJob(1, "ipfs://delivered-thread", hash);
  await escrow.connect(client).releaseJob(1);

  // Job 2: open, funded only.
  await escrow.connect(client).createJob(worker.address, "Audit the landing page copy", threeDays, { value: pay });

  const cfg = {
    rpcUrl: "http://127.0.0.1:8545",
    chainId: 31337,
    escrowAddress: await escrow.getAddress(),
    agentIdAddress: await agentId.getAddress(),
  };
  fs.writeFileSync(
    path.join(__dirname, "..", "web", "config.js"),
    "window.APP_CONFIG = " + JSON.stringify(cfg, null, 2) + ";\n"
  );
  console.log("escrow:", cfg.escrowAddress);
  console.log("agentId:", cfg.agentIdAddress);
  console.log("client:", client.address);
  console.log("worker:", worker.address);
}

main().catch((e) => { console.error(e); process.exit(1); });
