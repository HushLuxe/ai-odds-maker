// Shared frontend types — mirror the agent's TeeProofEnvelope (compute.ts)
// and the on-chain OddsOracle.OracleRecord / ResolutionRecord structs.

/** TEE attestation envelope returned per 0G Compute inference call. */
export interface TeeProofEnvelope {
  providerAddress: string;
  chatId: string | null;
  verified: boolean; // result of broker.inference.processResponse
  model: string;
  fetchedAt: number; // unix ms
}

export interface Odds {
  value: number; // YES probability, 0-100
  confidence: number; // 0-100
  reasoning: string;
  proof?: TeeProofEnvelope;
}

export interface Market {
  address: string;
  question: string;
  deadline: number;
  createdAt: number;
  creator: string;
  odds?: Odds;
}

/** On-chain OddsOracle.OracleRecord (mirrors contract struct). */
export interface OracleRecord {
  odds: number; // bps (0-10000)
  confidence: number; // bps
  reasoning: string;
  timestamp: number; // seconds
  verified: boolean;
}

export interface ResolutionRecord {
  outcome: boolean;
  evidence: string;
  timestamp: number;
  resolver: string;
}
