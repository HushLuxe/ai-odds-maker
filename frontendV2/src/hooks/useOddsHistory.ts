'use client';

import { useReadContract } from 'wagmi';
import { ORACLE_ABI } from '../lib/abis';
import { CONTRACTS } from '../lib/contracts';
import type { OracleRecord } from '../lib/types';

// Reads OddsOracle.getOddsHistory(market) for the detail-view history tab.
// Returns oracle records (newest last) + a loading flag.
export function useOddsHistory(marketAddress?: string) {
  const { data, isLoading, error, refetch } = useReadContract({
    address: CONTRACTS.oracle as `0x${string}`,
    abi: ORACLE_ABI,
    functionName: 'getOddsHistory',
    args: [marketAddress as `0x${string}`],
    query: { enabled: !!marketAddress },
  });

  // Convert bigint fields → numbers. Mirror contract: odds/confidence in bps
  // (0-10000); divide by 100 for the 0-100 UI range.
  const records: OracleRecord[] = (data as readonly unknown[] | undefined)?.map((r) => {
    const rec = r as {
      odds: bigint; confidence: bigint; reasoning: string; timestamp: bigint; verified: boolean;
    };
    return {
      odds: Number(rec.odds) / 100,
      confidence: Number(rec.confidence) / 100,
      reasoning: rec.reasoning,
      timestamp: Number(rec.timestamp),
      verified: rec.verified,
    };
  }) ?? [];

  return { records, isLoading, error, refetch };
}
