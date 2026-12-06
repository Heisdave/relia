// Relia front end. Reads are public (no wallet). Writes need a wallet.
const CFG = window.APP_CONFIG;
const ESCROW_ABI = [
  "function holdsAgentId(address) view returns (bool)",
  "function createJob(address,string,uint256) payable returns (uint256)",
  "function acceptJob(uint256)",
  "function deliverJob(uint256,string,bytes32)",
  "function releaseJob(uint256)",
  "function claimAfterReview(uint256)",
  "function refundExpired(uint256)",
  "function getJob(uint256) view returns (tuple(address client,address worker,uint256 amount,uint64 deadline,uint64 deliveredAt,uint8 status,string specURI,string deliveryURI,bytes32 deliveryHash))",
  "function getReputation(address) view returns (tuple(uint64 jobsAccepted,uint64 jobsDelivered,uint64 jobsCompleted,uint256 totalEarned,uint64 lastSettledAt))",
  "function workerCount() view returns (uint256)",
  "function workerAt(uint256) view returns (address)",
  "event JobCreated(uint256 indexed jobId,address indexed client,address indexed worker,uint256 amount,uint64 deadline,string specURI)"
];
const STATUS = ["Funded", "Accepted", "Delivered", "Settled", "Refunded"];

let readProvider, escrowRead, signer, escrowWrite, myAddress;

function $(id) { return document.getElementById(id); }
function fmtBNB(wei) { return ethers.formatEther(wei) + " BNB"; }
function fmtDate(sec) {
  if (!sec || sec === 0n) return "n/a";
  return new Date(Number(sec) * 1000).toLocaleString();
}
function short(a) { return a.slice(0, 6) + "..." + a.slice(-4); }

async function init() {
  readProvider = new ethers.JsonRpcProvider(CFG.rpcUrl);
  escrowRead = new ethers.Contract(CFG.escrowAddress, ESCROW_ABI, readProvider);
  $("netline").textContent =
    "Contract " + CFG.escrowAddress + " · chain " + CFG.chainId;
  loadWorkers();
  const params = new URLSearchParams(location.search);
  const agent = params.get("agent") || (location.hash.startsWith("#/agent/")
    ? location.hash.slice("#/agent/".length) : null);
  if (agent) { $("agentInput").value = agent; lookupAgent(agent); }
}

async function connect() {
  if (!window.ethereum) { $("walletLine").textContent = "No wallet found in this browser."; return; }
  const p = new ethers.BrowserProvider(window.ethereum);
  signer = await p.getSigner();
  myAddress = await signer.getAddress();
  escrowWrite = new ethers.Contract(CFG.escrowAddress, ESCROW_ABI, signer);
  $("walletLine").textContent = "Connected " + short(myAddress);
}

async function lookupAgent(addr) {
  const box = $("agentResult");
  if (!ethers.isAddress(addr)) { box.innerHTML = '<p class="err">That is not a wallet address.</p>'; return; }
  box.innerHTML = '<p class="small">Reading...</p>';
  try {
    const holds = await escrowRead.holdsAgentId(addr);
    const rep = await escrowRead.getReputation(addr);
    if (!holds && rep.jobsCompleted === 0n && rep.jobsAccepted === 0n) {
      box.innerHTML = '<p class="err">This wallet holds no Agent ID and has no work history here.</p>';
      return;
    }
    const rate = rep.jobsAccepted > 0n
      ? Math.round(Number(rep.jobsDelivered * 100n / rep.jobsAccepted)) + "%"
      : "n/a";
    box.innerHTML =
      '<div class="rep">' +
      '<div><b>' + rep.jobsCompleted.toString() + '</b><span>jobs completed</span></div>' +
      '<div><b>' + fmtBNB(rep.totalEarned) + '</b><span>total earned</span></div>' +
      '<div><b>' + rate + '</b><span>delivery rate</span></div>' +
      '<div><b>' + rep.jobsAccepted.toString() + '</b><span>jobs accepted</span></div>' +
      '<div><b>' + fmtDate(rep.lastSettledAt) + '</b><span>last paid</span></div>' +
      '</div>' +
      '<p class="small">Agent ID held: ' + (holds ? "yes" : "no") +
      ' · Profile link: <code>#/agent/' + addr + '</code></p>';
  } catch (e) {
    box.innerHTML = '<p class="err">Could not read the contract. ' + e.message + '</p>';
  }
}

async function loadWorkers() {
  const box = $("workerList");
  try {
    const n = await escrowRead.workerCount();
    if (n === 0n) { box.innerHTML = '<p class="small">No jobs yet. The first hire writes the first record.</p>'; return; }
    let html = "";
    for (let i = 0n; i < n; i++) {
      const w = await escrowRead.workerAt(i);
      const rep = await escrowRead.getReputation(w);
      html += '<div class="job"><span class="status">' + short(w) + '</span>' +
        ' <span class="meta">' + rep.jobsCompleted.toString() + ' completed · ' +
        fmtBNB(rep.totalEarned) + ' earned</span> ' +
        '<a href="#/agent/' + w + '" onclick="document.getElementById(\'agentInput\').value=\'' + w + '\';lookupAgent(\'' + w + '\');document.getElementById(\'agentResult\').scrollIntoView({behavior:\'smooth\',block:\'center\'})">view</a></div>';
    }
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<p class="err">Could not load. ' + e.message + '</p>';
  }
}

async function postJob() {
  const msg = $("postJobMsg");
  if (!escrowWrite) { msg.textContent = "Connect your wallet first."; return; }
  const worker = $("jobWorker").value.trim();
  const spec = $("jobSpec").value.trim();
  const amount = $("jobAmount").value;
  const secs = $("jobDays").value;
  if (!ethers.isAddress(worker)) { msg.textContent = "Worker address is not valid."; return; }
  if (!amount || Number(amount) <= 0) { msg.textContent = "Enter a payment amount."; return; }
  msg.textContent = "Posting...";
  try {
    const tx = await escrowWrite.createJob(worker, spec, BigInt(secs),
      { value: ethers.parseEther(amount) });
    const r = await tx.wait();
    msg.innerHTML = '<span class="ok">Job posted and payment locked. Tx ' + r.hash + '</span>';
    loadWorkers();
  } catch (e) {
    msg.innerHTML = '<span class="err">' + (e.shortMessage || e.message) + '</span>';
  }
}

async function loadJob() {
  const box = $("jobResult");
  const id = $("jobIdInput").value;
  if (!id) return;
  box.innerHTML = '<p class="small">Loading...</p>';
  try {
    const j = await escrowRead.getJob(BigInt(id));
    if (j.client === ethers.ZeroAddress) { box.innerHTML = '<p class="err">No such job.</p>'; return; }
    const st = STATUS[Number(j.status)];
    let actions = "";
    if (myAddress) {
      const mine = myAddress.toLowerCase();
      if (st === "Funded" && mine === j.worker.toLowerCase())
        actions += '<button onclick="act(\'accept\',' + id + ')">Accept job</button> ';
      if (st === "Accepted" && mine === j.worker.toLowerCase())
        actions += '<button onclick="deliverPrompt(' + id + ')">Deliver work</button> ';
      if (st === "Delivered" && mine === j.client.toLowerCase())
        actions += '<button onclick="act(\'release\',' + id + ')">Release payment</button> ';
      if (st === "Delivered" && mine === j.worker.toLowerCase())
        actions += '<button onclick="act(\'claim\',' + id + ')">Claim after review window</button> ';
      if ((st === "Funded" || st === "Accepted") && mine === j.client.toLowerCase())
        actions += '<button class="secondary" onclick="act(\'refund\',' + id + ')">Refund after deadline</button> ';
    } else if (st !== "Settled" && st !== "Refunded") {
      actions = '<p class="small">Connect the client or worker wallet to act on this job.</p>';
    }
    box.innerHTML =
      '<div class="job"><span class="status">Job #' + id + ': ' + st + '</span><br>' +
      '<span class="meta">Client ' + short(j.client) + ' · Worker ' + short(j.worker) +
      ' · Pay ' + fmtBNB(j.amount) + ' · Deadline ' + fmtDate(j.deadline) + '</span><br>' +
      '<span class="meta">Brief: ' + (j.specURI || "n/a") + '</span><br>' +
      (j.deliveryURI ? '<span class="meta">Delivered: ' + j.deliveryURI + ' · hash ' + j.deliveryHash.slice(0, 18) + '...</span><br>' : '') +
      actions + '<p class="small" id="jobMsg"></p></div>';
  } catch (e) {
    box.innerHTML = '<p class="err">' + e.message + '</p>';
  }
}

async function act(kind, id) {
  const msg = $("jobMsg");
  if (!escrowWrite) { msg.textContent = "Connect your wallet first."; return; }
  try {
    let tx;
    if (kind === "accept") tx = await escrowWrite.acceptJob(id);
    if (kind === "release") tx = await escrowWrite.releaseJob(id);
    if (kind === "claim") tx = await escrowWrite.claimAfterReview(id);
    if (kind === "refund") tx = await escrowWrite.refundExpired(id);
    msg.textContent = "Waiting for confirmation...";
    await tx.wait();
    loadJob(); loadWorkers();
  } catch (e) {
    msg.innerHTML = '<span class="err">' + (e.shortMessage || e.message) + '</span>';
  }
}

async function deliverPrompt(id) {
  const uri = prompt("Link to the delivered work:");
  if (!uri) return;
  const msg = $("jobMsg");
  try {
    const hash = ethers.keccak256(ethers.toUtf8Bytes(uri));
    const tx = await escrowWrite.deliverJob(id, uri, hash);
    msg.textContent = "Waiting for confirmation...";
    await tx.wait();
    loadJob();
  } catch (e) {
    msg.innerHTML = '<span class="err">' + (e.shortMessage || e.message) + '</span>';
  }
}

$("connectBtn").addEventListener("click", connect);
$("lookupBtn").addEventListener("click", () => lookupAgent($("agentInput").value.trim()));
$("postJobBtn").addEventListener("click", postJob);
$("jobLoadBtn").addEventListener("click", loadJob);
window.lookupAgent = lookupAgent;
window.act = act;
window.deliverPrompt = deliverPrompt;
init();
