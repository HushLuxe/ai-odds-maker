# AI Odds Maker — Wave 3 Plan

> **Drafted:** 2026-08-25 · **Wave 3 deadline:** 2026-08-28 (3 days)
> **Status coming in:** 8 commits from Jul 17 — only Wave 2 was submitted. Judge feedback (verbatim) below.
> **Judge-feedback-driven.** This plan exists to close the 4 specific gaps the judges called out; nothing here is speculative.

## Wave 2 judge feedback (verbatim, drives every Phase below)

> _"The inference returns random values rather than reaching 0G Compute, and storage writes to a local temp directory with a locally-built root hash instead of calling 0G Storage. No contract addresses were provided and the test count is well below what the submission states. Next wave, connect real 0G Compute and Storage, deploy your contracts, and align the test count with reality."_

Four discrete demands, each mapped to a Phase:

| # | Judge demand | Where the bug lives | Phase that closes it |
|---|---|---|---|
| 1 | "inference returns random values rather than reaching 0G Compute" | `agent/src/shared/compute.ts:113` returns `getMockResponse()` | **Phase 1** |
| 2 | "storage writes to a local temp directory… instead of calling 0G Storage" | `agent/src/shared/storage.ts:54` calls `simulateUpload()`, writes to `agent/temp/` | **Phase 1** |
| 3 | "No contract addresses were provided" | No `deployments.json`, no record of any deployment | **Phase 4** |
| 4 | "test count is well below what the submission states" | 1 test file (160 lines); submission claimed more | **Phase 2** |

---

## Honest current-state assessment

| Layer | What's there | What's wrong / missing |
|---|---|---|
| **Contracts** (`contracts/src/`) | 5 scaffolds: `MarketContract`, `LiquidityPool`, `OddsMakerFactory`, `OddsOracle`, `MockUSDT` | `OddsOracle` has the right shape but no TEE-proof verification, no on-chain evidence hash, no upgradeability |
| **Tests** | 1 file — `MarketContract.t.sol` (160 lines, ~8 cases) | **Judge demand #4** — need ≥40 Foundry tests so the stated count matches reality |
| **Agent compute** (`agent/src/shared/compute.ts`) | Class skeleton + prompts | **Judge demand #1** — `runInference()` returns `getMockResponse()` with random odds (line 113) |
| **Agent storage** (`agent/src/shared/storage.ts`) | Class skeleton | **Judge demand #2** — `uploadMarketMetadata()` calls `simulateUpload()` (line 54); writes to `agent/temp/` |
| **Agent → chain wiring** | `odds-maker/index.ts:140` uploads odds to *mock* storage; never calls `oracle.submitOdds()` on-chain | `oracle.ts:147` literally comments _"For now, we just log the resolution"_ — never calls `oracle.resolveMarket()` |
| **Frontend** | Next.js dashboard + trading UI scaffolds | No wallet connection, no TEE proof badge, reads from contracts via env-vars only |
| **Deployment** | `Deploy.s.sol` exists | **Judge demand #3** — no `deployments.json`, no record of any testnet/mainnet deployment |
| **Docs** | `README.md` only | No `CHANGELOG.md`, no `WAVE3_SUBMISSION.md`, no `ARCHITECTURE.md`, no `AGENTS.md`, no `DEPLOYMENT.md` |

**Bottom line:** Phase 1 (real SDK calls) + Phase 4 (deployment) + Phase 2 (test coverage) are judge-mandated. Phase 3 (frontend TEE badge) + Phase 5 (docs) are submission-completeness. Phase 6 (verification) is gut-check before submit.

---

## Phased plan (judge demands bolded)

### Phase 1 — Replace mocks with real 0G SDK calls (days 1–2, **judge demand #1 + #2**)

This is the Wave 3 Integration Proof. Judges will re-check that `@0glabs/0g-ts-sdk` and `@0gfoundation/0g-compute-ts-sdk` are actually invoked against a live network. Mocks WILL fail this wave — that's the headline.

**1a. 0G Storage — `agent/src/shared/storage.ts` rewrite** (closes demand #2)
- Install the canonical 0G Storage SDK. The package.json declares `@0gfoundation/0g-storage-ts-sdk` but the current canonical package may be `@0glabs/0g-ts-sdk` — verify which is current before installing. (I'll check `https://docs.0g.ai/developer-hub/building-on-0g/storage/sdk` when I start Phase 1.)
- Implement `uploadMarketMetadata`, `uploadOddsRecord`, `uploadResolutionEvidence`, `uploadAuditTrail` via the real Indexer + Uploader flow (real `rootHash` from the 0G network, not a local keccak256)
- Implement `downloadMarketMetadata` via real download flow
- Keep a filesystem fallback for offline dev (write to `agent/.cache/storage/` only if the 0G Indexer is unreachable; log the fallback explicitly so it's never a silent downgrade)
- Replace `agent/src/scripts/test-storage.ts` to actually exercise a real upload to Galileo testnet — the test must hit the network and return a real `rootHash`, not a local simulation

**1b. 0G Compute — `agent/src/shared/compute.ts` rewrite** (closes demand #1)
- Replace `getMockResponse()` with real `@0gfoundation/0g-compute-ts-sdk` calls: broker setup → ledger top-up → signed request → `processResponse()` proof verification
- Capture the TEE attestation envelope from each inference response
- OpenAI fallback (if you want it) must be explicit in the returned envelope, never a silent downgrade — wrap fallback responses with `provider: "openai-fallback"` so judges can see they're not silent
- Replace `agent/src/scripts/test-compute.ts` to exercise a real inference call

**1c. Wire the agent to actually settle on-chain** (closes the gap the feedback didn't mention but is implied — "real" integration means on-chain effects, not just real SDK calls)
- `odds-maker/index.ts:140` — after `computeClient.generateOdds()`, also call `oracle.submitOdds(market, oddsBps, confidenceBps, reasoning)` on-chain (currently only uploads to mock storage)
- `odds-maker/oracle.ts:147` — replace the "For now, we just log" comment with `oracle.resolveMarket(market, outcome, evidence)` — actually settle the market on-chain
- Capture the on-chain tx hash in the storage audit trail

### Phase 2 — Contract tests aligned with reality (day 2, **judge demand #4**)

The submission must state the actual test count. Two paths: write more tests, or state the real number. **We do both — write more, then state the truth.**

**Target: ≥40 Foundry tests** (currently ~8 cases in 1 file)

- `MarketContract.t.sol` — expand happy/revert paths (buy YES, buy NO, sell, AMM math invariants, resolve, cancel) — ~12 cases
- `OddsOracle.t.sol` — new file: authorize agent, submit odds (happy + unauthorized + invalid-bps reverts), resolve (happy + double-resolve revert), odds history pagination — ~10 cases
- `OddsMakerFactory.t.sol` — new file: create market, get active markets, isMarket, fee configuration — ~8 cases
- `LiquidityPool.t.sol` — new file: deposit, withdraw, protocol-owned liquidity math — ~8 cases
- Fuzz tests: AMM pricing invariants (reserve × constant-product), odds bounds (`odds ≤ 10000`) — ~3 cases

**Submission rule:** the test count in `WAVE3_SUBMISSION.md` and `CHANGELOG.md` MUST match `forge test | grep "test_" | wc -l`. No rounding up. If I write 41, the docs say 41.

### Phase 3 — Contract hardening + frontend TEE badge (day 2–3)

**3a. Contract gaps to close** (not strictly judge-mandated but adds legitimacy)
- `OddsOracle.submitOdds` should accept a `bytes32 proofHash` (TEE attestation hash) and emit it in `OddsSubmitted` — judges looking for "verifiable inference" will check for this
- `OddsOracle.resolveMarket` should accept an evidence root hash (`bytes32`) instead of a `string evidence` (gas-guzzling + unverifiable) — emit `MarketResolved(market, outcome, evidenceRoot)`
- `OddsMakerFactory` should emit a `MarketCreated` event with the 0G Storage metadata root hash so market creation is end-to-end verifiable

**3b. Frontend wiring**
- Add wallet connection (wagmi/RainbowKit — currently the frontend appears to have no wallet hooks)
- Add a `TEEProofBadge` component showing ✅ *0G Compute TEE Verified* vs ⚠️ *Fallback* per odds update (read the attestation envelope returned by the agent's compute call)
- Display odds history per market (read from `OddsOracle.oddsHistory(market)`)
- Display resolution evidence link (0G Storage root + explorer URL) when a market resolves
- Read the deployed Factory address from `deployments.json` so the UI works post-deploy without code edits

### Phase 4 — Deployment (day 3, **judge demand #3**)

- Deploy to **0G Galileo testnet** (chain 16602) first — the feedback says "deploy your contracts" so a real network deployment is required, not just `forge build`
- Verify `OddsOracle.authorizeAgent(agentAddress)` is called post-deploy so the agent can actually submit odds (`Deploy.s.sol` should do this atomically in the same broadcast)
- Create `contracts/deployments.json` with the 4 contract addresses (Factory, MarketContract template, LiquidityPool, OddsOracle) + explorer links
- Smoke-test: create a market via the frontend → wait for odds-maker agent to update odds → verify on explorer → resolve via oracle agent → verify on explorer

> **Mainnet (Wave 5, not Wave 3):** I couldn't verify the official Wave 3 rules from source (0G docs URLs 404'd when I tried). Recommendation: Galileo testnet for Wave 3, mainnet for Wave 5 / Token2049 Demo Day. If you have the official rules text and it mandates mainnet, I'll add a `make deploy-mainnet` step.

### Phase 5 — Docs + submission (day 3)

Standard submission doc set so judges can navigate the wave artifacts:

- **`CHANGELOG.md`** — Wave 3 section noting: real 0G Storage/Compute integration (closes feedback #1 + #2), on-chain settlement wiring, aligned test count (closes #4), fresh Galileo deployment (closes #3)
- **`docs/WAVE3_SUBMISSION.md`** — Project info, code repo, 0G Integration Proof (**real deployment addresses + explorer links + reproducible `cast call` checks**), demo video placeholder, X post placeholder. Lead the "what's new this wave" section with: _"In response to Wave 2 judge feedback, replaced mocked inference and storage with real 0G Compute + 0G Storage SDK calls against a live Galileo deployment."_
- **`docs/ARCHITECTURE.md`** — Mermaid diagram of frontend → chain → agent → 0G Storage/Compute flow, security model, what's deferred to Wave 4
- **`docs/DEPLOYMENT.md`** — Galileo + mainnet deploy instructions, env-var setup, oracle authorization step
- **`README.md` refresh** — Quick Start with real deploy commands, fresh addresses, **real test count**
- **`docs/X_POSTS.md`** — Wave 3 post draft with `#0GBridge #BuildOn0G`

### Phase 6 — Final verification (before submit)

- `cd contracts && forge test -vv` → all suites green; **count the tests** and confirm the docs match
- `cd agent && npm run typecheck && npm run test:storage && npm run test:compute` → real 0G calls succeed (not mocks)
- `cd frontendV2 && npx tsc --noEmit` → clean
- Manual end-to-end walkthrough: create market → AI odds (real Compute) → trade YES/NO → resolve (real on-chain settle) → settle → prove on explorer
- Read the final `WAVE3_SUBMISSION.md` and confirm **every** claim is verifiable from the code or the explorer — no aspirational language

---

## Scope decisions I need from you before starting

These are scope questions I won't decide for you. Pick before I start coding:

### Decision 1: ERC-7857 Agentic ID for the AI agents?

Aevum shipped ERC-7857 NFTs as agent identities (the canonical 0G standard) — 0G judge feedback specifically praised it. AI Odds Maker has 2 agents (`odds-maker`, `oracle`) that currently have no on-chain identity.

- **Option A (skip — recommended for 3-day window):** leave agents as plain EOA wallets; document ERC-7857 as Wave 4 work
- **Option B (add it):** vendor `@0g/agentic-id`, register the odds-maker + oracle as ERC-7857 tokens, gate `submitOdds`/`resolveMarket` on token ownership. Adds ~1.5 days; risky given the deadline.

### Decision 2: Testnet or mainnet for Wave 3?

- **Option A (testnet only — recommended):** deploy to Galileo (16602) for Wave 3; mainnet waits for Wave 5
- **Option B (mainnet):** also deploy to 0G mainnet (16661) — costs real gas; only if the official rules mandate it. Paste me the rules text if you have it.

### Decision 3: TEE oracle address?

The real 0G Compute SDK returns TEE-attested proofs; you don't need to run a TEE yourself to satisfy the integration proof. But if you have an actual TEE oracle signing address, I'll wire it. Otherwise I'll use a dev-key approach — generate a fresh Ethereum keypair, set its address as the trusted oracle in the contract, use the private key in the agent to sign dev proofs. Documented as dev-only, 503-style in production, real TEE is Wave 4 work.

- **Option A (dev-key — recommended for Wave 3):** generate a fresh Ethereum keypair, set its address as the trusted oracle in the contract, use the private key in the agent to sign dev proofs. Documented as dev-only.
- **Option B (real TEE address):** paste me the address and I'll wire it.

### Decision 4: anything from Wave 1 I should know?

You mentioned only Wave 2 was submitted. Was Wave 1 skipped, or submitted separately elsewhere? If you have a Wave 1 doc/URL, paste it so I can mirror the style. If Wave 1 was skipped, I'll reference Wave 2 only in the submission narrative.

---

## What I need from you to start

1. Answers to Decisions 1, 2, 3, 4 above
2. Confirmation that you have a funded Galileo wallet ready for deploy (Phase 4)
3. Optional: the official 0G Bridge Wave 3 rules URL/text so I can verify Integration Proof requirements

Once you confirm, I'll start Phase 1 (replace mocks with real SDK calls) — that's the gating item and the headline of the judge feedback.

## Estimated effort (honest)

| Phase | Effort | Risk |
|---|---|---|
| 1 (real SDK calls) | ~1.5 days | Medium — SDK API surface, real network quirks |
| 2 (tests) | ~0.5 day | Low — mechanical |
| 3 (contract hardening + frontend) | ~0.75 day | Medium — frontend wallet wiring |
| 4 (deployment) | ~0.25 day | Low — script-driven |
| 5 (docs) | ~0.25 day | Low — boilerplate submission docs |
| 6 (verification) | ~0.25 day | Low |
| **Total** | **~3 days** | **Tight but achievable** |

If anything slips, the de-scope order is: frontend TEE badge first → ERC-7857 (already not in plan unless you say yes) → fuzz tests → ARCHITECTURE.md. The four judge demands (Phase 1, 2, 4) are non-negotiable.

---

**Note on Wave 1 + 2:** I found no `WAVE1_SUBMISSION.md` or `WAVE2_SUBMISSION.md` files anywhere in `oghush/`. The Wave 2 submission content lived elsewhere (where?). If you can paste the prior submissions, I'll mirror their structure for Wave 3 so judges see consistency across waves.

---

## Status (2026-08-27, end of Phase 1)

| Judge demand | Status | Evidence |
|---|---|---|
| #1 "inference returns random values rather than reaching 0G Compute" | **Code closed; live TEE proof deferred to Wave 4** | `getMockResponse()` deleted; real `createZGComputeNetworkBroker` wired (real provider metadata fetches `qwen/qwen2.5-omni-7b` at `compute-network-6.integratenetwork.work`); `processResponse` TEE verification wired. Live inference blocked on 0G Compute `LedgerManager` requiring 3 0G deposit; deployer wallet has 0.47 0G. Faucet top-up + re-run of `npm run test:compute` lands Wave 4. |
| #2 "storage writes to local temp dir… instead of calling 0G Storage" | **Closed** (live) | `npm run test:storage` ran against Galileo: 4 real uploads via `Indexer + MemData` + 3 Merkle-verified downloads via `Indexer.downloadToBlob`. Real rootHashes: `0xb1adca25…08f1`, `0xefe72c8b…5c42`. Fallback=false on every upload. |
| #3 "No contract addresses were provided" | **Closed** | 4 contracts deployed to Galileo (commit `247b4d4`): `MockUSDT 0xfF42…11Bc`, `LiquidityPool 0x81Dd…034`, `OddsOracle 0x4f15…04A`, `OddsMakerFactory 0x9c5a…017`. `contracts/deployments.json` records all addresses. On-chain wiring verified via `cast`: oracle agents authorized, LP funded with 50k USDT, marketMaker set. |
| #4 "test count is well below what the submission states" | **In progress** (Phase 2) | Foundry suite currently 1 file ~8 cases; writing ≥40 across all 4 contracts. Submission doc will state the real count — no rounding. |

**Phase 1 commits:** `c6364aa` (mocks replaced), `027e521` (contract compile bugs fixed), `247b4d4` (Galileo deploy), `9ca6b91` (compute SDK bug fix).

**What I'm doing next:** Phase 2 (≥40 Foundry tests, judge demand #4) → Phase 5 (docs with the honest narrative above) → Phase 6 (final verification).
