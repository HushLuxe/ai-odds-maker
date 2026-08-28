'use client';

import { useState, useEffect } from 'react';
import { TradePanel } from '../components/TradePanel';
import { TEEProofBadge } from './TEEProofBadge';
import { useOddsHistory } from '../hooks/useOddsHistory';
import type { Odds, TeeProofEnvelope } from '../lib/types';

interface MarketDetailProps {
  marketAddress: string;
  question: string;
  deadline: number;
  odds: Odds & { yes: number; no: number };
  ammState: {
    yesReserve: number;
    noReserve: number;
  };
  userShares: {
    yes: number;
    no: number;
  };
  proof?: TeeProofEnvelope;
  onBack: () => void;
}

export function MarketDetail({
  marketAddress,
  question,
  deadline,
  odds,
  ammState,
  userShares,
  proof,
  onBack
}: MarketDetailProps) {
  const [activeTab, setActiveTab] = useState<'trade' | 'details' | 'history'>('trade');
  const { records: onChainHistory, isLoading: historyLoading } = useOddsHistory(marketAddress);

  const timeLeft = deadline - Math.floor(Date.now() / 1000);
  const daysLeft = Math.floor(timeLeft / 86400);
  const hoursLeft = Math.floor((timeLeft % 86400) / 3600);

  const handleTrade = (action: string, amount: number) => {
    console.log('Trade:', action, amount);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      {/* Header */}
      <header className="border-b border-purple-500/20 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={onBack}
            className="text-gray-400 hover:text-white"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-bold text-white line-clamp-1">{question}</h1>
            <p className="text-sm text-purple-300">Market Details</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Market Info */}
          <div className="lg:col-span-2">
            {/* Tabs */}
            <div className="flex gap-2 mb-6">
              {(['trade', 'details', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === tab
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'trade' && (
              <div className="space-y-6">
                {/* AI Odds Display */}
                <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-white">AI-Generated Odds</h3>
                    <span className="text-sm text-purple-300">{odds.confidence}% confidence</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-green-900/30 border border-green-500/20 rounded-lg p-4">
                      <div className="text-sm text-green-300 mb-1">YES</div>
                      <div className="text-3xl font-bold text-green-400">{odds.yes}%</div>
                    </div>
                    <div className="bg-red-900/30 border border-red-500/20 rounded-lg p-4">
                      <div className="text-sm text-red-300 mb-1">NO</div>
                      <div className="text-3xl font-bold text-red-400">{odds.no}%</div>
                    </div>
                  </div>

                  <div className="bg-gray-900/50 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-gray-400 mb-2">AI Reasoning</h4>
                    <p className="text-sm text-gray-300">{odds.reasoning}</p>
                  </div>

                  {/* TEE attestation proof for this odds update */}
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-400 mb-2">TEE Attestation</h4>
                    <TEEProofBadge proof={proof ?? (odds as Odds & { proof?: TeeProofEnvelope }).proof} variant="full" />
                  </div>
                </div>

                {/* AMM State */}
                <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
                  <h3 className="text-lg font-bold text-white mb-4">Liquidity Pool</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-400">YES Reserve</div>
                      <div className="text-xl font-bold text-white">${ammState.yesReserve.toFixed(2)}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400">NO Reserve</div>
                      <div className="text-xl font-bold text-white">${ammState.noReserve.toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* User Shares */}
                {(userShares.yes > 0 || userShares.no > 0) && (
                  <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
                    <h3 className="text-lg font-bold text-white mb-4">Your Position</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-sm text-gray-400">YES Shares</div>
                        <div className="text-xl font-bold text-green-400">{userShares.yes}</div>
                      </div>
                      <div>
                        <div className="text-sm text-gray-400">NO Shares</div>
                        <div className="text-xl font-bold text-red-400">{userShares.no}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'details' && (
              <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
                <h3 className="text-lg font-bold text-white mb-4">Market Details</h3>
                <dl className="space-y-4">
                  <div>
                    <dt className="text-sm text-gray-400">Market Address</dt>
                    <dd className="text-sm text-white font-mono">{marketAddress}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400">Question</dt>
                    <dd className="text-sm text-white">{question}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400">Deadline</dt>
                    <dd className="text-sm text-white">
                      {new Date(deadline * 1000).toLocaleString()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400">Time Remaining</dt>
                    <dd className="text-sm text-white">
                      {daysLeft > 0 ? `${daysLeft} days ` : ''}{hoursLeft} hours
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400">Resolution</dt>
                    <dd className="text-sm text-white">AI Oracle via 0G Compute</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400">Storage</dt>
                    <dd className="text-sm text-white">Decentralized via 0G Storage</dd>
                  </div>
                </dl>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
                <h3 className="text-lg font-bold text-white mb-4">Odds History</h3>
                <div className="space-y-3">
                  {historyLoading && (
                    <p className="text-sm text-gray-400">Loading on-chain odds history…</p>
                  )}
                  {!historyLoading && onChainHistory.length === 0 && (
                    <p className="text-sm text-gray-400">No odds updates recorded on-chain yet.</p>
                  )}
                  {!historyLoading && onChainHistory.length > 0 && (
                    [...onChainHistory].reverse().map((entry, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-gray-700">
                        <span className="text-sm text-gray-400">
                          {new Date(entry.timestamp * 1000).toLocaleString()}
                        </span>
                        <span className="text-sm text-white">{entry.odds.toFixed(0)}% YES</span>
                        <span className="text-xs text-purple-300">{entry.confidence.toFixed(0)}% conf</span>
                        <TEEProofBadge
                          proof={entry.verified ? {
                            providerAddress: '',
                            chatId: null,
                            verified: true,
                            model: '0G Compute',
                            fetchedAt: entry.timestamp * 1000,
                          } : null}
                          variant="compact"
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Trade Panel */}
          <div>
            <TradePanel
              marketAddress={marketAddress}
              question={question}
              odds={odds}
              onTrade={handleTrade}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
