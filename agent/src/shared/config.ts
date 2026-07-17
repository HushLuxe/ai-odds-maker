import { ethers } from 'ethers';
import * as dotenv from 'dotenv';

dotenv.config();

// 0G Chain configuration
export const OG_CHAIN_RPC = process.env.OG_CHAIN_RPC || 'https://evmrpc-testnet.0g.ai';
export const OG_CHAIN_ID = 16602;

// 0G Storage configuration
export const OG_INDEXER_RPC = process.env.OG_INDEXER_RPC || 'https://indexer-storage-testnet-turbo.0g.ai';

// 0G Compute configuration
export const COMPUTE_PROVIDER_ADDRESS = process.env.COMPUTE_PROVIDER_ADDRESS || '0xa48f01287233509FD694a22Bf840225062E67836';
export const COMPUTE_REQUIRE_TEE = process.env.COMPUTE_REQUIRE_TEE === '1';

// Contract addresses (update after deployment)
export const USDT_ADDRESS = process.env.USDT_ADDRESS || '';
export const FACTORY_ADDRESS = process.env.FACTORY_ADDRESS || '';
export const LIQUIDITY_POOL_ADDRESS = process.env.LIQUIDITY_POOL_ADDRESS || '';
export const ORACLE_ADDRESS = process.env.ORACLE_ADDRESS || '';

// Private keys
export const PRIVATE_KEY_ODDS_MAKER = process.env.PRIVATE_KEY_ODDS_MAKER || '';
export const PRIVATE_KEY_ORACLE = process.env.PRIVATE_KEY_ORACLE || '';

// Provider
export const provider = new ethers.JsonRpcProvider(OG_CHAIN_RPC, OG_CHAIN_ID);

// Wallets
export const oddsMakerWallet = PRIVATE_KEY_ODDS_MAKER 
  ? new ethers.Wallet(PRIVATE_KEY_ODDS_MAKER, provider)
  : null;

export const oracleWallet = PRIVATE_KEY_ORACLE
  ? new ethers.Wallet(PRIVATE_KEY_ORACLE, provider)
  : null;
