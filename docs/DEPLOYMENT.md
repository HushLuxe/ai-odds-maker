# AI Odds Maker — Deployment Guide

This guide covers deploying the 4 AI Odds Maker contracts to 0G Galileo testnet (chain 16602).

## Prerequisites

- [Foundry](https://book.getfoundry.sh/) installed
- A deployer wallet funded with 0G on Galileo (faucet: https://faucet.0g.ai/)
- ~0.03 0G for deploy gas (4 contracts + post-deploy wiring)

## 1. Configure secrets

```bash
cd contracts
cp .env.example .env
# Edit .env:
#   PRIVATE_KEY=0x<your 32-byte hex key>
#   ORACLE_ADDRESS=0x<oracle wallet address>
#   MARKET_MAKER_ADDRESS=0x<market maker wallet address>
#   OG_RPC_URL=https://evmrpc-testnet.0g.ai
```

For testnet, you can set `ORACLE_ADDRESS` + `MARKET_MAKER_ADDRESS` to the same wallet as the deployer — one wallet plays all 3 roles.

`.env` is gitignored — never commit it.

## 2. Install Foundry dependencies

```bash
cd contracts
forge install  # installs forge-std + openzeppelin-contracts into lib/
```

## 3. Deploy

```bash
# From the contracts/ directory:
forge script script/Deploy.s.sol:DeployOddsMaker \
  --rpc-url og_testnet \
  --broadcast \
  --legacy \
  -vvv
```

The script deploys in order:
1. `MockUSDT` (mints 1,000,000 USDT to deployer)
2. `LiquidityPool` (references USDT)
3. `OddsOracle`
4. `OddsMakerFactory` (references USDT + LP + Oracle)

Then wires roles:
5. `LiquidityPool.setMarketMaker(marketMakerAddress)` — deployer calls directly (LP's `onlyFactory`)
6. `OddsMakerFactory.setMarketMaker(marketMakerAddress)` — first-time setup is open
7. `OddsOracle.authorizeAgent(marketMakerAddress)` — authorizes the odds-maker
8. `OddsOracle.authorizeAgent(oracleAddress)` — authorizes the oracle
9. `usdt.transfer(marketMaker, 10000 USDT)` — funds the market maker
10. `usdt.approve(LP, 50000 USDT)` + `liquidityPool.deposit(50000 USDT)` — protocol-owned liquidity

Output:
```
USDT:             0x...
LiquidityPool:    0x...
OddsOracle:       0x...
OddsMakerFactory: 0x...
```

## 4. Verify on the explorer

- Galileo testnet explorer: https://chainscan-galileo.0g.ai

```bash
# Verify oracle authorized the deployer
cast call <ORACLE_ADDRESS> "authorizedAgents(address)" <DEPLOYER_ADDRESS> \
  --rpc-url https://evmrpc-testnet.0g.ai
# → 0x...0001 (true)

# Verify LP holds 50000 USDT
cast call <USDT_ADDRESS> "balanceOf(address)" <LP_ADDRESS> \
  --rpc-url https://evmrpc-testnet.0g.ai
# → 0x...a968163f0a57b400000 (50000 * 1e18)
```

## 5. Record addresses

Update `contracts/deployments.json` with the 4 addresses from the deploy output.

## 6. Point the agent at the deployment

```bash
cd agent
cp .env.example .env
# Edit .env:
#   PRIVATE_KEY_ODDS_MAKER=0x<odds-maker key>
#   PRIVATE_KEY_ORACLE=0x<oracle key>
#   USDT_ADDRESS=0x<from step 3>
#   FACTORY_ADDRESS=0x<from step 3>
#   LIQUIDITY_POOL_ADDRESS=0x<from step 3>
#   ORACLE_ADDRESS=0x<from step 3>
#   COMPUTE_PROVIDER_ADDRESS=0xa48f01287233509FD694a22Bf840225062E67836
```

## 7. Run the agent

```bash
cd agent
npm install
npm run start  # starts both odds-maker + oracle agents
```

## 8. Run real-network tests

```bash
cd agent
npm run test:storage  # real 0G Storage upload + Merkle-verified download
npm run test:compute  # real 0G Compute inference + TEE verification (needs 3 0G ledger deposit)
```

## Current deployment (Galileo testnet, 2026-08-27)

| Contract | Address |
|---|---|
| `MockUSDT` | `0xfF425c18b983A4A211890058b50F9c579ae711Bc` |
| `LiquidityPool` | `0x81DdE96A5d12711f23f842d9eB4738fc8AEf0034` |
| `OddsOracle` | `0x4f15817BF0A17688344CB3B670E67Fcb5164D04A` |
| `OddsMakerFactory` | `0x9c5a983Fa9C9cbF2CE862545337b05AF2514d017` |

Deployer: `0x6e73DEC7ac977F111bC4a6a67354998FB3184c4f`
