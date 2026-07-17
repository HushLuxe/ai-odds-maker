# AI Odds Maker

AI-powered prediction markets with real-time odds generation on 0G infrastructure.

## Overview

AI Odds Maker is a fully autonomous prediction market protocol that uses AI to generate and update odds in real-time. Built on 0G's modular infrastructure, it combines:

- **0G Chain** - Fast EVM-compatible L1 for market contracts and settlement
- **0G Compute** - Decentralized GPU network for AI odds generation
- **0G Storage** - Decentralized storage for market memory and audit trails

## Features

- **AI-Generated Odds** - Real-time odds powered by 0G Compute
- **Binary Markets** - YES/NO prediction markets with AMM pricing
- **Autonomous Resolution** - AI oracle resolves markets automatically
- **Decentralized Storage** - All market data stored on 0G Storage
- **Protocol-Owned Liquidity** - Autonomous market-making with deep liquidity

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (Next.js)                      │
│  - Create markets  - Trade YES/NO  - View AI odds           │
└───────────────────────────┬─────────────────────────────────┘
                            │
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
└───────────────┘   └───────────────┘   └───────────────┘
```

## Quick Start

### Prerequisites

- Node.js 20+
- npm
- Foundry
- 0G Galileo testnet tokens

### 1. Clone and Install

```bash
git clone <repo-url>
cd ai-odds-maker

# Install contract dependencies
cd contracts
forge install

# Install agent dependencies
cd ../agent
npm install

# Install frontend dependencies
cd ../frontendV2
npm install
```

### 2. Environment Setup

Create `.env` files in each directory:

**contracts/.env**
```
PRIVATE_KEY=<your_deployer_key>
ORACLE_ADDRESS=<oracle_wallet_address>
MARKET_MAKER_ADDRESS=<market_maker_wallet_address>
```

**agent/.env**
```
PRIVATE_KEY_ODDS_MAKER=<market_maker_private_key>
PRIVATE_KEY_ORACLE=<oracle_private_key>
FACTORY_ADDRESS=<deployed_factory_address>
```

**frontendV2/.env.local**
```
NEXT_PUBLIC_FACTORY_ADDRESS=<deployed_factory_address>
NEXT_PUBLIC_USDT_ADDRESS=<deployed_usdt_address>
```

### 3. Deploy Contracts

```bash
cd contracts
forge script script/Deploy.s.sol:DeployOddsMaker \
  --rpc-url og_testnet \
  --broadcast \
  --legacy \
  -vvv
```

### 4. Run the App

```bash
# Terminal 1: Frontend
cd frontendV2
npm run dev

# Terminal 2: Agents
cd agent
npm run start
```

Open http://localhost:3000

## 0G Components

### 0G Chain
- MarketContract - Binary YES/NO AMM trading
- LiquidityPool - Protocol-owned liquidity
- OddsMakerFactory - Market deployment and registry
- OddsOracle - AI odds and resolution management

### 0G Compute
- AI odds generation from news/data
- Market resolution analysis
- TEE-attested inference

### 0G Storage
- Market metadata storage
- AI odds history
- Resolution evidence
- Audit trails

## Testing

### Contract Tests
```bash
cd contracts
forge test --offline
```

### 0G Diagnostics
```bash
cd agent
npm run test:storage
npm run test:compute
```

## Tech Stack

- **Smart Contracts**: Solidity 0.8.20, Foundry, OpenZeppelin
- **Agent**: TypeScript, ethers.js
- **Frontend**: Next.js 14, React, Tailwind CSS
- **Infrastructure**: 0G Chain, 0G Compute, 0G Storage

## License

MIT
