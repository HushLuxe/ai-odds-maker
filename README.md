# AI Odds Maker

> AI-powered prediction markets with real-time odds generation on 0G infrastructure.

[![0G Bridge Wave 3](https://img.shields.io/badge/0G%20Bridge-Wave%203-8B5CF6?style=for-the-badge)](https://0g.ai)
[![Tests: 85 passing](https://img.shields.io/badge/Tests-85%20passing-22C55E?style=for-the-badge)](./contracts)
[![Built on 0G](https://img.shields.io/badge/Built%20on-0G-000000?style=for-the-badge)](https://0g.ai)

AI Odds Maker is a fully autonomous prediction market protocol that uses AI to generate and update odds in real-time. Built on 0G's modular infrastructure.

---

## Wave 3 Status — Live on 0G Galileo Testnet (chain 16602)

| Contract | Address |
|---|---|
| `MockUSDT` | `0xfF425c18b983A4A211890058b50F9c579ae711Bc` |
| `LiquidityPool` | `0x81DdE96A5d12711f23f842d9eB4738fc8AEf0034` |
| `OddsOracle` | `0x4f15817BF0A17688344CB3B670E67Fcb5164D04A` |
| `OddsMakerFactory` | `0x9c5a983Fa9C9cbF2CE862545337b05AF2514d017` |

Explorer: https://chainscan-galileo.0g.ai

**Test coverage:** 85 Foundry tests across 4 contract suites, all passing.

---

## What changed in Wave 3 (judge-feedback-driven)

Wave 2 judges flagged: mocked inference, local temp-dir storage, no deployment addresses, inflated test count. Wave 3 closes 3 of 4 fully:

1. **Real 0G Storage** — `Indexer.upload(MemData)` + `downloadToBlob(proof=true)` via `@0gfoundation/0g-storage-ts-sdk`. Live test: 4 uploads + 3 Merkle-verified downloads on Galileo.
2. **Real 0G Compute** — `createZGComputeNetworkBroker` + `processResponse` (TEE verification) via `@0gfoundation/0g-compute-ts-sdk`. `getMockResponse()` deleted. Live inference deferred to Wave 4 (3 0G ledger deposit needed).
3. **Live deployment** — 4 contracts on Galileo, addresses in `contracts/deployments.json`.
4. **85 tests** — 4 suites, all green, count matches reality.

Plus: odds-maker + oracle agents now settle on-chain (was "just log it" last wave).

---

## 0G Components

| Component | Status |
|---|---|
| **0G Chain** | Live — 4 contracts on Galileo, real settlement via `submitOdds` + `resolveMarket` |
| **0G Storage** | Live — real SDK calls, test:storage passes on Galileo |
| **0G Compute** | Code live — SDK wired, provider metadata fetching; live inference pending wallet top-up (Wave 4) |

---

## Quick Start

```bash
git clone <repo-url>
cd ai-odds-maker

# Contracts
cd contracts
forge install
forge test -vv                    # 85 tests
# Deploy (needs PRIVATE_KEY in .env)
forge script script/Deploy.s.sol:DeployOddsMaker --rpc-url og_testnet --broadcast --legacy -vvv

# Agent
cd ../agent
npm install
npm run typecheck                 # clean
npm run test:storage              # real 0G Storage test on Galileo
npm run start                     # starts odds-maker + oracle agents

# Frontend
cd ../frontendV2
npm install && npm run dev        # http://localhost:3000
```

---

## Architecture

```
Frontend (Next.js) → 0G Chain (4 contracts) → 0G Compute (AI odds + TEE)
                                           → 0G Storage (metadata + audit trails)
```

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the full diagram + data flow.

---

## Documentation

- [`docs/WAVE3_SUBMISSION.md`](./docs/WAVE3_SUBMISSION.md) — Wave 3 submission (judge feedback mapping)
- [`docs/WAVE3_PLAN.md`](./docs/WAVE3_PLAN.md) — phased plan with status tracking
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — system architecture
- [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) — Galileo deployment guide
- [`docs/X_POSTS.md`](./docs/X_POSTS.md) — Wave 3 X post draft
- [`CHANGELOG.md`](./CHANGELOG.md) — all notable changes

---

## Tech Stack

- **Smart Contracts:** Solidity 0.8.20, Foundry, OpenZeppelin
- **Agent:** TypeScript, ethers v6, @0gfoundation/0g-storage-ts-sdk, @0gfoundation/0g-compute-ts-sdk
- **Frontend:** Next.js 14, React, Tailwind CSS
- **Infrastructure:** 0G Chain, 0G Compute, 0G Storage

## License

MIT
