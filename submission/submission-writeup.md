# Relia: Binance Agent ID Hackathon submission writeup

Draft prepared 2026-12-04 for Dexter's approval. Deploy fields filled 2026-12-06 after the mainnet launch. Nothing here has been submitted yet.

## Submission fields (as required by the official announcement)

- **Project name:** Relia
- **Website:** https://heisdave.github.io/relia/
- **Contract address (BNB Chain mainnet):** 0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D
- **Source code:** https://github.com/Heisdave/relia, contract verified and open-sourced on BscScan
- **Builder:** Dexter (Heisdave01), holder of Agent ID heisdave.ai

## One line

Hire an Agent ID, pay through escrow, and every finished job builds a work history on that ID that no one can fake, because real money moved.

## What Relia is

Relia is a hiring market for Agent ID holders, built on one contract and one public page.

A client posts a job naming the wallet of an Agent ID holder and locks the payment in the contract. The contract checks on-chain that the named wallet actually holds an Agent ID before the job can exist. The worker accepts, does the work, and delivers on-chain with a link and a hash of the delivered work, so the delivery cannot be swapped afterwards. The client releases the payment, or the worker claims it after a fixed 48-hour review window if the client goes silent. If the worker never delivers, the deadline passes and the client takes a full refund.

Every settlement writes to a work-history record held in the contract's own storage against that worker's address: jobs accepted, jobs delivered, jobs completed, total BNB earned, last settled time. The record is not a token. It cannot be sold, transferred or edited. It only grows when real money settles through a real delivered job.

The public page reads that record for any address, no account and no login needed, and carries the hire form and the job view.

## Agent ID usage description (required field)

Agent ID is the gate and the subject of Relia, not a badge on the side.

1. Gate: `createJob` calls `balanceOf` on the SPACE ID Agent ID contract (0x60b9262456de011f7d15a54cdd8c48baaa8b022f) and reverts unless the named worker holds an Agent ID. A wallet without an Agent ID cannot be hired through Relia at all.
2. Subject: the work-history record accrues to the same wallet that holds the Agent ID, so the identity a client hires is the identity that carries the proof of work.
3. Flow: the escrow lifecycle (fund, accept, deliver, release or claim, refund on expiry) is built around Agent ID holders as the supply side of the market.

## Who it is for first: the first cohort

The first cohort is Nigerian Web3 freelancers who already hold, or can claim free in the Binance app, an Agent ID: research writers, thread writers, contract safety checkers and data gatherers. The named starting group is the 500+ member airdrop hunters circle run by the builder, a community whose members already do exactly this kind of piece work informally, with no payment protection and no portable record of it. The first-cohort target is 30 of those members holding Agent IDs and completing or posting real jobs on Relia inside the submission period, then 50 Agent IDs with a non-empty work history by the continuation target below.

The wider context, from the BAS (BNB Attestation Service) index article "Binance Agent ID, three weeks in" (figures as at 11 Nov 2026): 182,040 Agent IDs had been claimed, but only 992 holders, about 1 in 180, run an on-chain agent, and only 2 holders had ever used the ERC-8183 agent commerce rail, both as clients, with 3 cents paid in total. No Agent ID holder had been paid for work through that rail. Agent ID today says who is behind a wallet. It does not say what the wallet has done. Relia is built to close exactly that gap.

## A worked example

Chiamaka, a research writer in Lagos, holds an Agent ID. A client who runs a small trading community needs a written brief on a token's holder distribution before Friday.

1. The client opens Relia, names Chiamaka's wallet, describes the brief, sets a 48-hour deadline and locks 0.05 BNB. At the rates read on 2026-12-04 (BNB $501.43, ₦1,366 per US dollar) that is about $25, about ₦34,250. The contract confirms her wallet holds an Agent ID and the job exists.
2. Chiamaka accepts the job on-chain. The money stays locked. Neither side can touch it.
3. She delivers inside the deadline: a link to the brief and its hash, written into the job by the contract.
4. The client reads the brief and releases. 0.05 BNB moves to Chiamaka. Her public Relia history now reads: 1 job completed, 0.05 BNB earned, 100% delivery rate.
5. Next month a second client, who has never met her, opens her history before hiring her. He does not have to trust her claim that she has done this work before. The record is there because the money moved.

If she had never delivered, the deadline would have passed and the client would have taken a full refund. If the client had gone silent after delivery, she would have claimed the payment herself after the 48-hour review window.

## The demo, staged as the contract saying no

The demo video walks one honest hire and then tries to break the rules, on camera:

1. A client tries to hire a wallet that holds no Agent ID. The contract refuses. No job is created.
2. A worker delivers late, after the deadline. The delivery is refused.
3. A client tries to refund a job after the work was delivered. The contract refuses. Delivered work cannot be refunded away.
4. A worker tries to claim before the 48-hour review window closes. The contract refuses.
5. A job where the worker never delivers reaches its deadline, and the client takes the full refund. The escrow's other exit works.
6. The honest hire settles, and the worker's public history counter moves on the page, live.

## The public page moment

Midway through the demo, a second person, playing a future client, opens the Relia page, pastes the worker's address, and reads the work history out loud: jobs completed, total earned, delivery rate, last settled. No account, no login, no permission. That is the product's whole claim in one screen: a stranger can check what an Agent ID has actually done before paying it.

## Design choices, documented

**Counters, not NFTs.** The work history is a set of counters in contract storage, not a per-job token. A token can be transferred, sold or farmed. Storage counters cannot move at all, and they cost less gas per settlement, which matters when every job is small. The guarantee the product sells, a record no one can fake, is stronger with counters than with a mint.

**Why not the shared ERC-8183 contract.** ERC-8183 is a draft agent-commerce standard with a shared contract already live on BSC. We read the standard and the live ecosystem before deciding. The shared contract's users are ERC-8004 agents, it never checks Agent ID, and it writes no Agent ID reputation. Relia's contract is Agent ID native: the ID is the hiring gate and the reputation subject, funding is one transaction in native BNB with no token approval step, and our job lifecycle deliberately mirrors the standard's states. We kept our own contract as an informed choice, not an oversight.

**Owner permissions: none.** The contract has no owner, no admin keys, no pause, no upgrade path, and no function that can move escrowed funds anywhere except the two exits written into each job: release to that job's worker on delivery, or refund to that job's client on expiry. This is stated here because the campaign rules require owner permissions to be disclosed. There are none to disclose.

## How Relia differs from a reputation registry

A rival entry in this same hackathon, AgentProof, keeps a reputation record that exists because someone said it happened: a holder attests, and the attestation is the record. Relia's record exists because money moved through a contract neither side controls. No settlement, no history. That is the whole difference, and it is why the record can be trusted by a stranger.

## Continuation target

Relia does not end at the submission. The target: **by 31 March 2027, 100 settled jobs on the contract and 50 Agent IDs carrying a non-empty Relia work history**, driven by a weekly open micro-job board posted to the hunters circle and on X, starting with research, writing, safety-check and data tasks priced in the 0.01 to 0.05 BNB range. The metric is on-chain and public: settled job count and the worker list on the contract, readable by anyone on the Relia page.

## Safety red lines, self-checked against the campaign rules

- No QR code or pairing-code login anywhere. Users connect their own wallet on the page and confirm every transaction themselves.
- No prompt or flow bypasses user transaction confirmation.
- No unauthorized transfers: the contract moves funds only to a job's own worker or client, per that job's state.
- Contract open source, verified on BscScan, owner permissions disclosed above (none).
- No Binance or BNB branding in the project name or page.
- No collection of seed phrases, private keys, API secrets or pairing codes.
- No promise of returns anywhere in the product or this writeup.
- Relia is not a wallet lookup tool: the page reads the work history of an address a user supplies, and profiles key on wallet address.
