'use client';

import { TeeProofEnvelope } from '../lib/types';
import { COMPUTE_PROVIDER_ADDRESS } from '../lib/contracts';

interface TEEProofBadgeProps {
  proof?: TeeProofEnvelope | null;
  /** Compact = inline pill (cards); full = expandable block (detail view). */
  variant?: 'compact' | 'full';
}

// Renders the TEE attestation status of an AI odds update.
// ✅ 0G Compute TEE Verified — green, when processResponse() returned true.
// ⚠️ Fallback / Unverified — amber, when no ZG-Res-Key header or verification failed.
export function TEEProofBadge({ proof, variant = 'compact' }: TEEProofBadgeProps) {
  if (!proof) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs text-gray-500"
        title="No TEE proof attached to this odds update"
      >
        <span className="w-1.5 h-1.5 bg-gray-600 rounded-full" />
        No TEE proof
      </span>
    );
  }

  const verified = proof.verified && !!proof.chatId;

  if (variant === 'compact') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
          verified ? 'bg-green-900/40 text-green-300' : 'bg-amber-900/40 text-amber-300'
        }`}
        title={
          verified
            ? `TEE signature verified via 0G Compute processResponse\nchatId: ${proof.chatId}\nmodel: ${proof.model}`
            : `TEE verification did not pass — fallback inference\nmodel: ${proof.model}`
        }
      >
        <span className={`w-1.5 h-1.5 rounded-full ${verified ? 'bg-green-400' : 'bg-amber-400'}`} />
        {verified ? '0G Compute TEE Verified' : 'Fallback / Unverified'}
      </span>
    );
  }

  // full variant
  return (
    <div
      className={`rounded-lg border p-4 ${
        verified ? 'bg-green-900/20 border-green-500/30' : 'bg-amber-900/20 border-amber-500/30'
      }`}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className={`w-2 h-2 rounded-full ${verified ? 'bg-green-400' : 'bg-amber-400'}`} />
        <span className={`text-sm font-semibold ${verified ? 'text-green-300' : 'text-amber-300'}`}>
          {verified ? '0G Compute TEE Verified' : 'Fallback / Unverified Inference'}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <dt className="text-gray-400">Status</dt>
        <dd className="text-white">
          {verified
            ? 'TEE signature verified via broker.inference.processResponse'
            : 'No ZG-Res-Key header or verification failed — treated as fallback'}
        </dd>
        <dt className="text-gray-400">Model</dt>
        <dd className="text-white font-mono">{proof.model || 'unknown'}</dd>
        <dt className="text-gray-400">Chat ID</dt>
        <dd className="text-white font-mono break-all">{proof.chatId || '—'}</dd>
        <dt className="text-gray-400">Provider</dt>
        <dd className="text-white font-mono break-all">
          {proof.providerAddress || COMPUTE_PROVIDER_ADDRESS}
        </dd>
        <dt className="text-gray-400">Fetched</dt>
        <dd className="text-white">{new Date(proof.fetchedAt).toLocaleString()}</dd>
      </dl>
    </div>
  );
}
