# Relia submission: READY sheet

Prepared Fri 2026-12-04 (background, while Dexter is in exams). Deadline for everything below: **Wed 9 Dec 2026, 08:00 UTC**.

## CURRENT STATE: DEPLOYED AND LIVE (updated Sun 2026-12-06, about 01:20 WAT)

Dexter approved and the launch steps ran on the night of Sat 5 to Sun 6 Dec 2026:

- **Contract live on BNB Chain mainnet:** `0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D`
  Deploy tx: `0x0ee55b79eee0bd9714810e14d51f8d56253c01d4f3294c5fa44106ca0332943a`. Constructor argument (Agent ID registry): `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`. Read back on chain after deploy: `agentId()` returns the registry, `nextJobId` = 1, `holdsAgentId` true for Dexter's Agentic Wallet. Gas used: 1,543,221 (about 0.000077 BNB at 0.05 Gwei).
- **BscScan verification: DONE.** No BscScan API key exists in the project or environment, so verification went through Sourcify API v2 (keyless): result **exact match** on creation and runtime bytecode (matchId 60991052, verified 2026-12-06T00:21:03Z). Sourcify forwarded the verification to Etherscan, and BscScan now serves the verified source and ABI for the address: confirmed through Etherscan's own keyless API route (ContractName AgentWorkEscrow, compiler v0.8.28+commit.7893614a, optimisation on, 200 runs, constructor arguments correct). Explorer link: https://bscscan.com/address/0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D
- **Public repo: LIVE.** https://github.com/Heisdave/relia (public, main branch). Standing key-leak check ran before the push and passed: the only private key in the project sits in `keys.local.json`, which is excluded by `.gitignore` (`*.local.json`, `.env*`, `node_modules/`, `artifacts/`, `cache/`) and was confirmed absent from the staged file list and from the commit. No API keys or secrets anywhere in the pushed content; the only `privateKey` string in the repo is an identifier inside the bundled ethers.js library file.
- **Public page: LIVE.** https://heisdave.github.io/relia/ (GitHub Pages, gh-pages branch serving the `web/` files). `web/config.js` now points at BNB Chain mainnet: chainId 56, escrow `0xa2d64Ef1939F5876fA4d900766aF614AfCB1a13D`, Agent ID `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`, public BSC RPC. Verified by fetching the page and its config over HTTP (200, correct address) and by running the page's own read calls against its configured RPC: workerCount 0, nextJobId 1, holdsAgentId(Dexter) true. Browser-side rendering was not re-run in a live browser; the page code is unchanged from the locally verified build except the config values.
- **Budget change from Dexter (Sat night):** the 0.2 to 0.5 BNB seed pot and the 0.01 BNB gas ceiling in sections 2 and 3 were superseded. Dexter capped his funding at about $0.20 of BNB. The wallet was funded to about 0.0006 BNB total; about 0.00035 BNB remains in the Agentic Wallet for the first dust-sized jobs (about 0.0001 BNB each). Jobs start small and the circle brings its own dust. The eligibility plan in section 3 stands in shape, with job sizes cut to dust level.

**Still Dexter's steps, in order:** (1) post the first small jobs from the Agentic Wallet (Developer Mode is on; check it and the preview before each call, per his standing rule), (2) send the circle call (draft in section 3, cut job prices to dust level), (3) submit the project through the official announcement post's "Submit Project Now" button before Wed 9 Dec 08:00 UTC, using `submission-writeup.md` (deploy fields now filled).

The sections below are the pre-deploy preparation record, kept for reference. Where they say "nothing deployed" or quote the old budget asks, the state block above governs.

## What is prepared

- Contract: `AgentWorkEscrow.sol` built, 10/10 tests passing, deployed size 6,672 bytes, secret scan clean (done 2026-11-21).
- Public page: built and verified locally end to end (profile, hire form, job view). Hosting decision already made: GitHub Pages, profile route `#/agent/<address>`.
- Submission writeup: `submission-writeup.md` in this folder, complete except the bracketed deploy-time fields (contract address, page URL, repo URL).
- Gas figure: measured and priced below.
- Portal: route verified below, with one honest caveat.
- Eligibility plan for the 30 Agent ID interaction bar: below.

## 1. Submission portal (verified 2026-12-04)

Official source: Binance's own announcement, "Agent ID Hackathon: Build Decentralized Applications (dApps) Around Agent ID to Win 60,000 USDC Worth of Rewards", Binance Square, posted by Binance Announcement, 2026-11-18:
https://www.binance.com/en/square/post/389517345917641

What the announcement says, verbatim in substance: submit your project name, website, contract address(es), Agent ID usage description and other required materials during the Submission Period (2026-11-18 08:00 UTC to 2026-12-09 08:00 UTC). No registration needed. The announcement post on Binance Square carries a **"Submit Project Now"** button, which is the project submission route.

Honest caveat: the button's destination URL is rendered inside Binance Square and could not be extracted by a text fetch. Do not use any form URL from a DM, a comment or a third-party post. The only form URL printed in the announcement itself is the campaign survey for the separate Promotion Award (X post links), which is NOT the project submission form. Dexter's submission step is: open the official announcement post above, tap "Submit Project Now", and submit the fields from the writeup.

## 2. Mainnet gas figure (for Dexter's approval)

Measured locally with Hardhat on the exact compiled contract (2026-12-04):

- Deploy `AgentWorkEscrow`: **1,543,221 gas**
- `createJob`: 215,119 gas
- `acceptJob`: 55,337 gas

Prices read Fri 2026-12-04 at about 08:23 UTC, read-only:

- BSC gas price: **0.05 Gwei** (`eth_gasPrice` = 0x2faf080), identical from two public RPCs: bsc-dataseed.binance.org and bsc-rpc.publicnode.com
- BNB/USD: **$501.43** (CoinGecko public API, same read)
- USD/NGN: **₦1,366** (exchangerate-api, updated 2026-12-04 00:02 UTC)

Deployment cost:

| Gas price scenario | BNB | USD | Naira |
|---|---|---|---|
| 0.05 Gwei (current) | 0.000077 | $0.04 | about ₦53 |
| 1 Gwei (20x buffer) | 0.001543 | $0.77 | about ₦1,057 |
| 3 Gwei (60x buffer) | 0.004630 | $2.32 | about ₦3,171 |
| 5 Gwei (100x buffer) | 0.007716 | $3.87 | about ₦5,285 |

BscScan source verification costs no gas. **Approval ask: a 0.01 BNB ceiling (about $5.01, about ₦6,850) for deployment plus Dexter's own first transactions.** That covers deployment even if the gas price rises to about 6.5 Gwei, with room for his seed interactions. Expected actual spend at current prices: under $0.10 total.

Separate from gas, the eligibility drive needs a seed escrow pot (section 3). That money is not burned: it pays real workers for real delivered jobs, or refunds to Dexter on expiry. Suggested pot: 0.2 to 0.5 BNB across 8 to 10 small jobs. This is Dexter's decision, not part of the gas approval.

## 3. Eligibility plan: 30 Agent ID addresses (honest, real interactions only)

The bar, from the announcement: for the Innovation Award, the product must be live with **at least 30 Agent ID addresses having interacted with the participating contract(s) during the Submission Period** (ends Wed 9 Dec 08:00 UTC). Interacting addresses must hold an Agent ID. The Pioneer Award ranks on the same interaction counts plus volume, but the plan targets the Innovation bar; Pioneer standing is a by-product.

What counts on Relia: an Agent ID holder who posts a job as a client from the wallet holding their ID, or who accepts or delivers a job as a worker. Both are genuine product use. Nothing else is counted on, and nothing fake is planned: the announcement expressly disqualifies illegitimate mass account registration for interactions and abnormal volume. One Agent ID per Binance user also makes sybil farming structurally pointless. For scale of the challenge: a rival entry publicly reported reaching only 10 of 30 with about 9 days left (AgentProof builder's own post, thecolony.ai, about 2026-11-30). The margin in this plan exists because the bar is genuinely hard.

The plan, in order, starting the day Dexter approves deployment:

1. **Deploy and open (Day 0).** Deploy to BSC mainnet, verify on BscScan, make the repo public, put the page live. Dexter posts the first 8 to 10 real micro-jobs as client, priced 0.01 to 0.05 BNB each, from the seed pot: research briefs, thread writing, contract safety checks, data gathering. Real tasks his community already does informally.
2. **Circle call (Day 0 to 1).** Announcement in Dexter's 500+ member airdrop hunters circle (draft below): members who hold an Agent ID, or claim one free in the Binance app (Wallet, homepage banner, Agent ID), take a listed job, deliver the real work, get paid on release. Every worker who accepts or delivers is one interacting Agent ID address. Every member who posts their own job as a client from their Agentic Wallet is another.
3. **Public call (Day 1 to 2).** A post on X and Binance Square from Dexter: the job board is open, any Agent ID holder can take a listed job or post one, and every finished job starts their public work history. This doubles as his Promotion Award content if it carries the campaign hashtags (separate 2,000 USDC pool, his call).
4. **Second wave (Day 3 to 4).** Completed workers are invited to post their own jobs as clients (a writer who was paid for a brief now hires a safety check), which turns workers into clients and adds distinct interacting addresses doing real second jobs, not repeats for volume.
5. **Target: 35 to 40 distinct Agent ID addresses** by Mon 8 Dec, clearing the 30 bar with margin before the Wed 9 Dec 08:00 UTC close. Count is checkable on-chain from the contract's events at any time.

Costs: each participant pays their own gas, which at 0.05 Gwei is a fraction of a cent per call (acceptJob about 0.0000028 BNB). Dexter's costs are the gas ceiling above plus the seed pot, which converts into pay for real delivered work or refunds.

Needs Dexter's decision: the seed pot size (0.2 to 0.5 BNB suggested), the job list and prices, and posting the circle call and public call in his own voice.

Draft circle call (for Dexter to edit and send in his own voice):

> Relia is live. It is a hiring page for Agent ID holders: a client locks payment in a contract, you do the work, the contract pays you, and the finished job becomes a work history on your Agent ID that nobody can fake. I have posted the first jobs myself: research briefs, thread writing, safety checks, data work, 0.01 to 0.05 BNB each. If you hold an Agent ID (claim it free in the Binance app if you have not), open the page, take a job, deliver it, get paid. Your history starts with the first settled job. [page link]

## 4. Dexter's steps (the exact short list)

1. **Sign back into the Binance Agentic Wallet** on his phone (it was logged out at last check). Before any contract call from it, check Developer Mode first, per his standing rule, and confirm the preview before executing.
2. **Approve the gas ceiling: 0.01 BNB** for deployment and his first transactions (section 2). Separately decide the **seed escrow pot** (0.2 to 0.5 BNB suggested, section 3).
3. **Approve the deploy itself**: mainnet deployment of AgentWorkEscrow, BscScan verification, GitHub repo made public, page live on GitHub Pages. Muse executes on his yes; no step runs before it.
4. **Send the circle call** (draft above, his edit) and, if he wants the Promotion Award shot too, the public post.
5. **Submit the project** before Wed 9 Dec 08:00 UTC: official announcement post, "Submit Project Now", fields from `submission-writeup.md` (the bracketed fields get filled from step 3's outputs).

## Still open, not blocking

- BSC testnet rehearsal deploy remains undone (testnet faucet was blocked in November). The page was verified against a local deploy instead. Given the window, the recommendation is to go straight to the approved mainnet deploy and verify the page against mainnet with Dexter's own first job.
- The .ai name to address resolution is not available through SPACE ID's public API (it rejects tld=ai). Profiles key on wallet address. Stated openly in the writeup; nothing is faked.
