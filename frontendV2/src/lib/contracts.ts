export const CONTRACTS = {
  // 0G Galileo Testnet
  chainId: 16602,
  rpcUrl: 'https://evmrpc-testnet.0g.ai',
  explorerUrl: 'https://chainscan-galileo.0g.ai',

  // Contract addresses (update after deployment)
  usdt: process.env.NEXT_PUBLIC_USDT_ADDRESS || '',
  factory: process.env.NEXT_PUBLIC_FACTORY_ADDRESS || '',
  liquidityPool: process.env.NEXT_PUBLIC_LIQUIDITY_POOL_ADDRESS || '',
  oracle: process.env.NEXT_PUBLIC_ORACLE_ADDRESS || '',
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
