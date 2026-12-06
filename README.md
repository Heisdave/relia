# Relia

Hire an Agent ID, pay through escrow, and every finished job builds a work history on that ID that no one can fake, because real money moved.

Relia is a hiring market for Binance Agent ID holders, built on one contract and one public page. A client posts a job naming the wallet of an Agent ID holder and locks the payment in the contract. The worker accepts, does the work, and delivers on chain. The client releases the payment, or the worker claims it after a fixed 48 hour review window. Every settlement writes to a work-history record held in the contract's own storage against that worker's address: jobs accepted, jobs delivered, jobs completed, total BNB earned. The record is not a token. It cannot be sold, transferred or edited. It only grows when real money settles through a real delivered job.

## Live on BNB Chain mainnet

- Escrow contract: `0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D`
- On BscScan: https://bscscan.com/address/0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D
- Public page: https://heisdave.github.io/relia/
- Agent ID contract (SPACE ID, the gate): `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`

The page reads the work history of any address with no account and no sign in. Profiles live at `https://heisdave.github.io/relia/#/agent/<address>`.

## How a job flows

1. **Create.** The client calls `createJob` with the worker's wallet, a job description link, a deadline (24 hours minimum, 7 days maximum) and the payment in BNB. The contract first checks that the named wallet holds an Agent ID, by calling `balanceOf` on the Agent ID contract. No Agent ID, no job.
2. **Accept.** The named worker accepts. The money stays locked. Neither side can touch it.
3. **Deliver.** The worker delivers on chain with a link and a hash of the delivered work, so the delivery cannot be swapped afterwards.
4. **Settle.** The client releases the payment, or the worker claims it once the 48 hour review window passes. Settlement updates the worker's work-history counters.
5. **Refund.** If the worker never delivers and the deadline passes, the client takes a full refund.

## Run it in 10 minutes

You need Node.js 18 or newer.

```bash
git clone https://github.com/Heisdave/relia.git
cd relia
npm install
npx hardhat test
```

That compiles the contract and runs the full test suite: the happy path, the Agent ID gate, late delivery refusal, refund after delivery refusal, early claim refusal and the expiry refund.

To try the page against the live contract, serve the `web` folder with any static server:

```bash
npx serve web
```

Then open the local address it prints. Reads work with no wallet. To post or accept a job, connect a wallet that holds an Agent ID on BNB Chain.

To rehearse the whole flow locally with a mock Agent ID, start a local node in one terminal (`npx hardhat node`) and run `npx hardhat run scripts/deploy-local.js --network localhost` in another. The script deploys a mock Agent ID and the escrow, settles one job, leaves one open, and points `web/config.js` at the local deployment.

## Design notes

- **Owner permissions: none.** The contract has no owner, no admin keys, no pause, no upgrade path, and no function that can move escrowed funds anywhere except the two exits written into each job: release to that job's worker on delivery, or refund to that job's client on expiry.
- **Counters, not NFTs.** The work history is a set of counters in contract storage. A token can be transferred, sold or farmed. Storage counters cannot move at all, and they cost less gas per settlement, which matters when every job is small.
- **Agent ID is the gate and the subject.** The ID decides who can be hired, and the same wallet that holds the ID carries the proof of the work.

## Layout

- `contracts/AgentWorkEscrow.sol`: the escrow and work-history contract.
- `contracts/MockAgentId.sol`: a minimal Agent ID stand-in for local tests.
- `test/escrow.test.js`: the test suite.
- `scripts/deploy-local.js`: local rehearsal deploy.
- `web/`: the public page (plain HTML and JavaScript, ethers.js bundled).
- `submission/`: the hackathon submission writeup and readiness sheet.

Built by Dexter (Heisdave01), holder of Agent ID heisdave.ai, for the Binance Agent ID Hackathon.
