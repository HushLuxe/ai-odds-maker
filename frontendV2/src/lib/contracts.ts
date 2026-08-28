// Deployed contract addresses — sourced from contracts/deployments.json
// (0G Galileo Testnet, chain 16602, deployed 2026-08-27).
// Hardcoded as defaults so the UI works post-deploy without code edits;
// NEXT_PUBLIC_* env vars still override for local/alternate deploys.

export const DEPLOYED_ADDRESSES = {
  usdt: '0xfF425c18b983A4A211890058b50F9c579ae711Bc',
  factory: '0x9c5a983Fa9C9cbF2CE862545337b05AF2514d017',
  liquidityPool: '0x81DdE96A5d12711f23f842d9eB4738fc8AEf0034',
  oracle: '0x4f15817BF0A17688344CB3B670E67Fcb5164D04A',
} as const;

export const CONTRACTS = {
  chainId: 16602,
  rpcUrl: process.env.NEXT_PUBLIC_OG_CHAIN_RPC || 'https://evmrpc-testnet.0g.ai',
  explorerUrl: process.env.NEXT_PUBLIC_OG_EXPLORER || 'https://chainscan-galileo.0g.ai',

  usdt: process.env.NEXT_PUBLIC_USDT_ADDRESS || DEPLOYED_ADDRESSES.usdt,
  factory: process.env.NEXT_PUBLIC_FACTORY_ADDRESS || DEPLOYED_ADDRESSES.factory,
  liquidityPool: process.env.NEXT_PUBLIC_LIQUIDITY_POOL_ADDRESS || DEPLOYED_ADDRESSES.liquidityPool,
  oracle: process.env.NEXT_PUBLIC_ORACLE_ADDRESS || DEPLOYED_ADDRESSES.oracle,
};

export const NETWORK = {
  name: '0G Galileo Testnet',
  chainId: 16602,
  rpcUrl: 'https://evmrpc-testnet.0g.ai',
  blockExplorer: 'https://chainscan-galileo.0g.ai',
  nativeCurrency: {
    name: '0G',
    symbol: 'OG',
    decimals: 18,
  },
};

// 0G Galileo as a viem Chain — required by wagmi v2 createConfig.
// Not in viem's default chain list, so we define it here.
import { defineChain } from 'viem';

export const galileoTestnet = defineChain({
  id: 16602,
  name: '0G Galileo Testnet',
  nativeCurrency: NETWORK.nativeCurrency,
  rpcUrls: {
    default: { http: ['https://evmrpc-testnet.0g.ai'] },
    public: { http: ['https://evmrpc-testnet.0g.ai'] },
  },
  blockExplorers: {
    default: { name: '0G ChainScan', url: 'https://chainscan-galileo.0g.ai' },
  },
  testnet: true,
});

export const COMPUTE_PROVIDER_ADDRESS =
  process.env.NEXT_PUBLIC_COMPUTE_PROVIDER_ADDRESS || '0xa48f01287233509FD694a22Bf840225062E67836';
