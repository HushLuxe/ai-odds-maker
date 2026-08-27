# Changelog

All notable changes to AI Odds Maker are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [0.3.0] — 2026-08-27 · Wave 3 (judge-feedback-driven)

### Wave 2 judge feedback (verbatim, drives every change below)

> _"The inference returns random values rather than reaching 0G Compute, and storage writes to a local temp directory with a locally-built root hash instead of calling 0G Storage. No contract addresses were provided and the test count is well below what the submission states. Next wave, connect real 0G Compute and Storage, deploy your contracts, and align the test count with reality."_

Four demands. Status: 3 closed fully, 1 code-closed with live proof deferred to Wave 4.

### Fixed — Real 0G Storage integration (closes demand #2)

- `agent/src/shared/storage.ts`: replaced `simulateUpload()` (which wrote to `agent/temp/` and returned a local keccak256 as a fake rootHash) with real `Indexer.upload(MemData, RPC_URL, signer)` from `@0gfoundation/0g-storage-ts-sdk@1.2.11`
- Replaced `simulateDownload()` with `Indexer.downloadToBlob(rootHash, {proof: true})` — Merkle-proof-verified downloads
- Filesystem fallback now gated behind `LOCAL_FS_FALLBACK=1` and explicitly flagged `[FALLBACK]` in logs — never a silent downgrade
- `npm run test:storage` runs against Galileo testnet: 4 real uploads + 3 Merkle-verified downloads, fallback=false on every upload

### Fixed — Real 0G Compute integration (closes demand #1 — code; live TEE proof deferred to Wave 4)

- `agent/src/shared/compute.ts`: deleted `getMockResponse()` (line 113 — the literal `Math.random()`-based odds stub judges flagged)
- Replaced with real `createZGComputeNetworkBroker(wallet)` from `@0gfoundation/0g-compute-ts-sdk@0.9.0`
- Full inference flow wired: `depositFund` → `transferFund` (auto-acks TEE signer) → `getServiceMetadata` → `getRequestHeaders` → `fetch /chat/completions` → `processResponse` (TEE signature verification via `ZG-Res-Key` header)
- Captures a `TeeProofEnvelope { providerAddress, chatId, verified, model, fetchedAt }` per inference call
- Real provider metadata fetched: `qwen/qwen2.5-omni-7b` at `compute-network-6.integratenetwork.work/v1/proxy`
- Live inference call deferred to Wave 4: 0G Compute `LedgerManager` requires 3 0G prepaid deposit; deployer wallet has 0.47 0G. Faucet top-up planned before Wave 4.

### Fixed — Real 0G Chain settlement (bonus — not a judge demand but was stubbed)

- `agent/src/odds-maker/index.ts`: replaced `"// For now, we'll store in 0G Storage"` comment with real `oracle.submitOdds(market, odds, confidence, reasoning)` on-chain tx
- `agent/src/odds-maker/oracle.ts`: replaced `"// For now, we just log the resolution"` comment with real `oracle.resolveMarket(market, outcome, evidence)` on-chain tx
- Audit trail now captures BOTH the 0G Storage rootHash AND the on-chain settle tx hash AND the TEE proof envelope

### Added — Live deployment to 0G Galileo Testnet (closes demand #3)

- 4 contracts deployed via `forge script` broadcast (chain 16602, deployer `0x6e73DEC7ac977F111bC4a6a67354998FB3184c4f`):
  - `MockUSDT`: `0xfF425c18b983A4A211890058b50F9c579ae711Bc`
  - `LiquidityPool`: `0x81DdE96A5d12711f23f842d9eB4738fc8AEf0034`
  - `OddsOracle`: `0x4f15817BF0A17688344CB3B670E67Fcb5164D04A`
  - `OddsMakerFactory`: `0x9c5a983Fa9C9cbF2CE862545337b05AF2514d017`
- On-chain wiring verified via `cast`: oracle agents authorized, LP funded with 50000 USDT, marketMaker set
- `contracts/deployments.json` records all addresses

### Fixed — Contract compile bugs (pre-existing scaffold)

- `LiquidityPool.constructor`: `collateral = _collateral` was assigning a plain address to an IERC20-typed variable. Cast explicitly: `collateral = IERC20(_collateral)`
- `OddsMakerFactory.getActiveMarkets`: `MarketContract(addr).market().state` failed (Solidity auto-getter tuple access). Added `MarketContract.marketState()` view function; factory now calls that.
- `OddsMakerFactory.setMarketMaker`: was guarded by `isAuthorized(msg.sender)` which excludes the deployer (marketMaker not yet set). Fixed: allow first-time setup when `marketMaker == address(0)`.
- `LiquidityPool.allocateToMarket`: was doing a direct `IERC20.transfer` without calling `MarketContract.seedLiquidity` (so AMM reserves were never set). Now approves the market + calls `seedLiquidity` atomically.
- `Deploy.s.sol`: post-deploy wiring reordered so the deployer EOA wires the LP directly (LP's `onlyFactory` sees the deployer, not the Factory contract).

### Added — Test suite (closes demand #4)

- **85 Foundry tests** across 4 suites, all green:
  - `MarketContract.t.sol`: 32 tests (create / seed / buy YES+NO / sell / redeem yes+no / resolve / cancel / updateOdds / math invariants / unauthorized reverts)
  - `OddsOracle.t.sol`: 19 tests (authorize/revoke / submitOdds happy + reverts / odds history / resolveMarket happy + double-resolve + unauthorized)
  - `OddsMakerFactory.t.sol`: 20 tests (createMarket + reverts / getMarket by index + OOB / getActiveMarkets filtering / setMarketMaker auth / isAuthorized / constructor state)
  - `LiquidityPool.t.sol`: 14 tests (constructor / setMarketMaker auth / deposit happy + reverts / withdraw happy + reverts / getAvailableLiquidity math)
- Pre-Wave-3 reality: 1 test file, ~8 cases, broken `setUp()` that reverted so 0 tests actually ran
- Test count in this doc + WAVE3_SUBMISSION.md matches `forge test --summary` exactly — no rounding

### Added — Documentation

- `docs/WAVE3_PLAN.md` — phased plan mapping each judge demand to a phase, with honest status tracking
- `docs/WAVE3_SUBMISSION.md` — submission doc with verbatim judge feedback, verifiable evidence, honest limitations statement
- `docs/ARCHITECTURE.md` — system architecture diagram + 0G component wiring
- `docs/DEPLOYMENT.md` — Galileo deployment guide
- `docs/X_POSTS.md` — Wave 3 X post draft
- `README.md` refreshed with real deploy commands + fresh addresses + real test count

---

## [0.2.0] — 2026-07-17 · Wave 2 submission

- Initial smart contract scaffolds: `MarketContract`, `LiquidityPool`, `OddsMakerFactory`, `OddsOracle`, `MockUSDT`
- Agent scaffolds: `odds-maker/index.ts`, `odds-maker/oracle.ts`, `shared/compute.ts`, `shared/storage.ts`
- Frontend v0.1: Next.js dashboard + trading UI
- **Known issues (flagged by judges):** 0G Compute and Storage integrations were mocked; no deployment addresses; test count overstated

---

## [0.1.0] — 2026-07-17 · Initial scaffold

- Project setup with README and configuration
- `package.json` with concurrently-based dev workflow
