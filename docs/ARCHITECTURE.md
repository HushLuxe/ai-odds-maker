# AI Odds Maker — Architecture

> **One-liner:** AI-powered prediction markets with real-time odds generation on 0G infrastructure.

---

## System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (Next.js)                      │
│  - Create markets  - Trade YES/NO  - View AI odds           │
└───────────────────────────┬─────────────────────────────────┘
                            │ wagmi / ethers
┌───────────────────────────▼─────────────────────────────────┐
│                     0G Chain (EVM)                           │
│  - MarketContract  - LiquidityPool  - OddsOracle  - Factory │
└───────────────────────────┬─────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
        ▼                   ▼                   ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│  0G Compute   │   │  0G Storage   │   │  0G Chain     │
│  - AI odds    │   │  - Market     │   │  - Settlement │
│  - Resolution │   │    metadata   │   │  - Trading    │
│  - TEE proof  │   │  - Audit trail│   │               │
└───────────────┘   └───────────────┘   └───────────────┘
        ▲                   ▲                   ▲
        │                   │                   │
┌───────┴───────────────────┴───────────────────┴───────────┐
│                    Agent (TypeScript)                      │
│  - odds-maker: polls markets → 0G Compute → submitOdds    │
│  - oracle: polls deadlines → 0G Compute → resolveMarket   │
└───────────────────────────────────────────────────────────┘
```

---

## Contracts (0G Chain — Galileo testnet, chain 16602)

| Contract | Address | Role |
|---|---|---|
| `MockUSDT` | `0xfF425c18b983A4A211890058b50F9c579ae711Bc` |ERC20 collateral token for testnet |
| `LiquidityPool` | `0x81DdE96A5d12711f23f842d9eB4738fc8AEf0034` | Protocol-owned liquidity; seeds markets with collateral |
| `OddsOracle` | `0x4f15817BF0A17688344CB3B670E67Fcb5164D04A` | AI odds submission + market resolution; `authorizedAgents` gating |
| `OddsMakerFactory` | `0x9c5a983Fa9C9cbF2CE862545337b05AF2514d017` | Market deployment + registry + active-markets filtering |

### Data flow

1. **Market creation**: user calls `Factory.createMarket(question, deadline)` → deploys a new `MarketContract` → `Factory` registers it
2. **Liquidity seeding**: `LiquidityPool.allocateToMarket(market, amount)` (marketMaker-only) → approves + calls `MarketContract.seedLiquidity(amount)` → sets AMM YES/NO reserves
3. **Trading**: users `buyShares(isYes, amount, minOut)` / `sellShares(isYes, shares, minOut)` — constant-product AMM with 1% fee
4. **AI odds**: odds-maker agent polls markets → calls 0G Compute for TEE-attested inference → calls `OddsOracle.submitOdds(market, odds, confidence, reasoning)` → oracle updates `MarketContract.lastOdds`
5. **Resolution**: oracle agent polls deadlines → calls 0G Compute for resolution analysis → calls `OddsOracle.resolveMarket(market, outcome, evidence)` → market settles
6. **Redemption**: users call `redeemWinningShares()` after resolution → payout in USDT

---

## Agent (TypeScript, `agent/`)

### `odds-maker` agent (`src/odds-maker/index.ts`)

Polls active markets every 30s. For each market whose odds are stale (>5 min):
1. Reads AMM state from `MarketContract.getAmmState`
2. Calls `OGComputeClient.generateOdds(question, context)` — real 0G Compute inference + TEE proof
3. Uploads odds record to 0G Storage via `OGStorageClient.uploadOddsRecord`
4. Calls `OddsOracle.submitOdds(market, oddsBps, confidenceBps, reasoning)` — on-chain settle
5. Uploads audit trail to 0G Storage (captures storage rootHash + settle tx hash + TEE proof envelope)

### `oracle` agent (`src/odds-maker/oracle.ts`)

Polls active markets every 60s. For each market past deadline:
1. Downloads market metadata from 0G Storage
2. Calls `OGComputeClient.analyzeResolution(question, evidence)` — real 0G Compute inference + TEE proof
3. Uploads resolution evidence to 0G Storage
4. Calls `OddsOracle.resolveMarket(market, outcome, reasoning)` — on-chain settle
5. Uploads audit trail to 0G Storage (captures storage rootHash + settle tx hash + TEE proof envelope)

### 0G Storage client (`src/shared/storage.ts`)

- Real `@0gfoundation/0g-storage-ts-sdk@1.2.11` — `Indexer.upload(MemData, RPC, signer)` + `Indexer.downloadToBlob(rootHash, {proof: true})`
- Local JSON index (`~/.cache/ai-odds-maker/storage-index.json`) maps `marketAddress` → `rootHash` (0G Storage is content-addressed, not key-addressed)
- Filesystem fallback gated behind `LOCAL_FS_FALLBACK=1`, flagged `[FALLBACK]` — never silent

### 0G Compute client (`src/shared/compute.ts`)

- Real `@0gfoundation/0g-compute-ts-sdk@0.9.0` — `createZGComputeNetworkBroker(wallet)`
- Flow: `ledger.depositFund(3)` → `ledger.transferFund(provider, 'inference', 1e18)` → `inference.getServiceMetadata` → `inference.getRequestHeaders` → `fetch /chat/completions` → `inference.processResponse(provider, chatId)` (TEE verification)
- Returns `TeeProofEnvelope { providerAddress, chatId, verified, model, fetchedAt }` per call
- `getMockResponse()` deleted (was the Wave 2 judge feedback target)

---

## Security model

- **OddsOracle**: `submitOdds` + `resolveMarket` are `onlyAuthorized` — only the odds-maker + oracle wallets (set during deploy)
- **MarketContract**: `updateOdds` + `resolve` are `onlyOracle`; `seedLiquidity` is `onlyLiquidityPool`; `cancel` is factory-or-oracle
- **LiquidityPool**: `allocateToMarket` + `returnFromMarket` are `onlyMarketMaker`; `setMarketMaker` is `onlyFactory`
- **OddsMakerFactory**: `setMarketMaker` first-time setup is open (when `marketMaker == address(0)`); subsequent changes require `isAuthorized`
- **ReentrancyGuard** on `MarketContract` (buy/sell/redeem) and `LiquidityPool`

---

## What's deferred to Wave 4

- Real TEE-oracle `OwnershipProof` signing via 0G Compute (live inference call needs 3 0G prepaid ledger deposit; wallet has 0.47 0G)
- `proofHash` field on `OddsOracle.submitOdds` (on-chain TEE attestation anchoring)
- Evidence root hash (`bytes32`) on `OddsOracle.resolveMarket` instead of `string evidence`
- ERC-7857 Agentic IDs for the odds-maker + oracle agents
- 0G Pay session lifecycle for per-inference billing
