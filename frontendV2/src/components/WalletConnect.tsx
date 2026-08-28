'use client';

import { useEffect, useRef } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';

interface WalletConnectProps {
  isConnected: boolean;
  address: string;
  onConnect: (address: string) => void;
  onDisconnect: () => void;
}

// Real wallet connection via RainbowKit (replaces the earlier simulated
// setTimeout + '0x1234...5678' stub). RainbowKit's ConnectButton handles
// wallet selection, network switching to 0G Galileo (16602), and account
// display. We lift wagmi's account state up to the parent via onConnect/
// onDisconnect so non-wagmi components still receive connection updates.
export function WalletConnect({ onConnect, onDisconnect }: WalletConnectProps) {
  const account = useAccount();
  const last = useRef<string | undefined>(undefined);

  useEffect(() => {
    const addr = account.address;
    if (addr && addr !== last.current) {
      last.current = addr;
      onConnect(addr);
    } else if (!addr && last.current) {
      last.current = undefined;
      onDisconnect();
    }
  }, [account.address, onConnect, onDisconnect]);

  return (
    <ConnectButton
      label="Connect Wallet"
      showBalance={false}
      chainStatus={{ smallScreen: 'icon', largeScreen: 'full' }}
    />
  );
}
