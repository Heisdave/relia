// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Minimal view of the SPACE ID Agent ID contract (ERC-721, soulbound)
///         on BNB Chain: 0x60b9262456de011f7d15a54cdd8c48baaa8b022f
interface IAgentId {
    function balanceOf(address owner) external view returns (uint256);
}

/// @title AgentWorkEscrow
/// @notice Hire an Agent ID holder, pay through escrow, and every finished job
///         writes a permanent, non-transferable work-history record against
///         that Agent ID's wallet. The record lives in this contract's
///         storage, so it cannot be sold, moved or faked: it only grows when
///         real money settles through a real delivered job.
///
/// @dev Owner permissions: NONE. This contract has no owner, no admin keys,
///      no pause, no upgrade path and no function that can move escrowed
///      funds anywhere except the two exits written into each job (release
///      to the worker on delivery, refund to the client on expiry).
///      Funds for a job can only ever go to that job's worker or back to
///      that job's client.
contract AgentWorkEscrow is ReentrancyGuard {
    uint256 public constant MIN_DEADLINE_SECONDS = 24 hours;
    uint256 public constant MAX_DEADLINE_SECONDS = 7 days;
    uint256 public constant REVIEW_WINDOW_SECONDS = 48 hours;

    IAgentId public immutable agentId;

    enum JobStatus {
        Funded,
        Accepted,
        Delivered,
        Settled,
        Refunded
    }

    struct Job {
        address client;
        address worker;
        uint256 amount;
        uint64 deadline; // last moment the worker may deliver
        uint64 deliveredAt; // 0 until delivered
        JobStatus status;
        string specURI; // what the job asks for (link / IPFS)
        string deliveryURI; // where the delivered work lives
        bytes32 deliveryHash; // hash of the delivered work, cannot be swapped after the fact
    }

    struct Reputation {
        uint64 jobsAccepted;
        uint64 jobsDelivered;
        uint64 jobsCompleted; // delivered AND paid
        uint256 totalEarned; // wei settled to this worker, ever
        uint64 lastSettledAt;
    }

    uint256 public nextJobId = 1;
    mapping(uint256 => Job) private _jobs;
    mapping(address => Reputation) private _reputation;
    mapping(address => bool) private _isKnownWorker;
    address[] private _workers;

    event JobCreated(
        uint256 indexed jobId,
        address indexed client,
        address indexed worker,
        uint256 amount,
        uint64 deadline,
        string specURI
    );
    event JobAccepted(uint256 indexed jobId, address indexed worker);
    event JobDelivered(
        uint256 indexed jobId,
        address indexed worker,
        string deliveryURI,
        bytes32 deliveryHash
    );
    event JobSettled(uint256 indexed jobId, address indexed worker, uint256 amount);
    event JobRefunded(uint256 indexed jobId, address indexed client, uint256 amount);

    constructor(address agentIdContract) {
        require(agentIdContract != address(0), "agent id contract is zero");
        agentId = IAgentId(agentIdContract);
    }

    /// @notice True when the wallet holds at least one Agent ID.
    function holdsAgentId(address wallet) public view returns (bool) {
        return agentId.balanceOf(wallet) > 0;
    }

    /// @notice Post a job for a named worker and lock the pay in escrow.
    /// @param worker Wallet of the Agent ID holder being hired.
    /// @param specURI Link describing the job.
    /// @param deadlineSeconds Delivery window: 24 hours to 7 days.
    function createJob(
        address worker,
        string calldata specURI,
        uint256 deadlineSeconds
    ) external payable returns (uint256 jobId) {
        require(msg.value > 0, "job must carry payment");
        require(worker != address(0), "worker is zero");
        require(worker != msg.sender, "cannot hire yourself");
        require(
            deadlineSeconds >= MIN_DEADLINE_SECONDS &&
                deadlineSeconds <= MAX_DEADLINE_SECONDS,
            "deadline outside 24h to 7d"
        );
        require(holdsAgentId(worker), "worker holds no Agent ID");

        jobId = nextJobId++;
        Job storage job = _jobs[jobId];
        job.client = msg.sender;
        job.worker = worker;
        job.amount = msg.value;
        job.deadline = uint64(block.timestamp + deadlineSeconds);
        job.status = JobStatus.Funded;
        job.specURI = specURI;

        if (!_isKnownWorker[worker]) {
            _isKnownWorker[worker] = true;
            _workers.push(worker);
        }

        emit JobCreated(jobId, msg.sender, worker, msg.value, job.deadline, specURI);
    }

    /// @notice The hired worker accepts the job.
    function acceptJob(uint256 jobId) external {
        Job storage job = _jobs[jobId];
        require(job.client != address(0), "job does not exist");
        require(msg.sender == job.worker, "only the worker");
        require(job.status == JobStatus.Funded, "job not open for accept");
        require(block.timestamp <= job.deadline, "job expired");

        job.status = JobStatus.Accepted;
        _reputation[job.worker].jobsAccepted += 1;
        emit JobAccepted(jobId, msg.sender);
    }

    /// @notice The worker submits the finished work: a link plus the hash of
    ///         the work itself, so what was delivered cannot be swapped later.
    function deliverJob(
        uint256 jobId,
        string calldata deliveryURI,
        bytes32 deliveryHash
    ) external {
        Job storage job = _jobs[jobId];
        require(job.client != address(0), "job does not exist");
        require(msg.sender == job.worker, "only the worker");
        require(job.status == JobStatus.Accepted, "job not accepted");
        require(block.timestamp <= job.deadline, "past the deadline");
        require(deliveryHash != bytes32(0), "delivery hash is zero");

        job.status = JobStatus.Delivered;
        job.deliveredAt = uint64(block.timestamp);
        job.deliveryURI = deliveryURI;
        job.deliveryHash = deliveryHash;
        _reputation[job.worker].jobsDelivered += 1;
        emit JobDelivered(jobId, msg.sender, deliveryURI, deliveryHash);
    }

    /// @notice The client checks the work and releases the pay.
    function releaseJob(uint256 jobId) external nonReentrant {
        Job storage job = _jobs[jobId];
        require(job.client != address(0), "job does not exist");
        require(msg.sender == job.client, "only the client");
        require(job.status == JobStatus.Delivered, "nothing delivered");

        _settle(jobId, job);
    }

    /// @notice If the client goes silent after delivery, the worker can claim
    ///         the pay once the fixed 48 hour review window has passed.
    function claimAfterReview(uint256 jobId) external nonReentrant {
        Job storage job = _jobs[jobId];
        require(job.client != address(0), "job does not exist");
        require(msg.sender == job.worker, "only the worker");
        require(job.status == JobStatus.Delivered, "nothing delivered");
        require(
            block.timestamp >= uint256(job.deliveredAt) + REVIEW_WINDOW_SECONDS,
            "review window still open"
        );

        _settle(jobId, job);
    }

    /// @notice If the worker never delivers by the deadline, the client takes
    ///         the pay back. A delivered job can never be refunded here.
    function refundExpired(uint256 jobId) external nonReentrant {
        Job storage job = _jobs[jobId];
        require(job.client != address(0), "job does not exist");
        require(msg.sender == job.client, "only the client");
        require(
            job.status == JobStatus.Funded || job.status == JobStatus.Accepted,
            "job already delivered or closed"
        );
        require(block.timestamp > job.deadline, "deadline not reached");

        job.status = JobStatus.Refunded;
        uint256 amount = job.amount;
        emit JobRefunded(jobId, msg.sender, amount);
        (bool ok, ) = payable(job.client).call{value: amount}("");
        require(ok, "refund transfer failed");
    }

    function _settle(uint256 jobId, Job storage job) internal {
        job.status = JobStatus.Settled;
        uint256 amount = job.amount;

        Reputation storage rep = _reputation[job.worker];
        rep.jobsCompleted += 1;
        rep.totalEarned += amount;
        rep.lastSettledAt = uint64(block.timestamp);

        emit JobSettled(jobId, job.worker, amount);
        (bool ok, ) = payable(job.worker).call{value: amount}("");
        require(ok, "payment transfer failed");
    }

    function getJob(uint256 jobId) external view returns (Job memory) {
        return _jobs[jobId];
    }

    /// @notice The public work history of any Agent ID wallet. Anyone can read
    ///         it, no account needed. This is the reputation layer.
    function getReputation(address worker) external view returns (Reputation memory) {
        return _reputation[worker];
    }

    function workerCount() external view returns (uint256) {
        return _workers.length;
    }

    function workerAt(uint256 index) external view returns (address) {
        return _workers[index];
    }
}
