'use client';

import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { galileoTestnet } from './contracts';

// wagmi config for RainbowKit. 0G Galileo (16602) is the only supported chain —
// it's a custom viem chain (not in wagmi's default list), so we pass it explicitly.
// getDefaultConfig wires up default wallets + uses the chain's rpcUrls for transport.
//
// RainbowKit v2 requires a WalletConnect Cloud projectId for WalletConnect modal
// support. Set NEXT_PUBLIC_WC_PROJECT_ID to enable WalletConnect; without it the
// app still renders and injected wallets (MetaMask, etc.) still work.
export const wagmiConfig = getDefaultConfig({
  appName: 'AI Odds Maker',
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || '00000000000000000000000000000000',
  chains: [galileoTestnet],
  ssr: true,
});

export { galileoTestnet };
