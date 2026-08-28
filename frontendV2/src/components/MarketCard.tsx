'use client';

import { TEEProofBadge } from './TEEProofBadge';
import type { Market } from '../lib/types';

interface MarketCardProps {
  market: Market;
  onTrade: (action: string) => void;
}

export function MarketCard({ market, onTrade }: MarketCardProps) {
  const odds = market.odds?.value ?? 50;
  const confidence = market.odds?.confidence ?? 50;
  const timeLeft = market.deadline - Math.floor(Date.now() / 1000);
  const daysLeft = Math.floor(timeLeft / 86400);
  const hoursLeft = Math.floor((timeLeft % 86400) / 3600);

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6 hover:border-purple-500/40 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h4 className="text-lg font-semibold text-white mb-2 line-clamp-2">
            {market.question}
          </h4>
          <p className="text-xs text-gray-400">
            Created by {market.creator}
          </p>
        </div>
      </div>

      {/* AI Odds Display */}
      <div className="bg-gray-900/50 rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-400">AI Odds</span>
          <span className="text-xs text-purple-300">{confidence}% confidence</span>
        </div>
        <div className="flex justify-end mb-2">
          <TEEProofBadge proof={market.odds?.proof} variant="compact" />
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-green-400">YES</span>
              <span className="text-lg font-bold text-green-400">{odds}%</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full" 
                style={{ width: `${odds}%` }}
              />
            </div>
          </div>
          
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-red-400">NO</span>
              <span className="text-lg font-bold text-red-400">{100 - odds}%</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-red-500 h-2 rounded-full" 
                style={{ width: `${100 - odds}%` }}
              />
            </div>
          </div>
        </div>

        {/* AI Reasoning */}
        {market.odds?.reasoning && (
          <p className="text-xs text-gray-400 mt-3 line-clamp-2">
            {market.odds.reasoning}
          </p>
        )}
      </div>

      {/* Time Remaining */}
      <div className="flex items-center justify-between text-sm text-gray-400 mb-4">
        <span>Time Remaining</span>
        <span className="text-purple-300">
          {daysLeft > 0 ? `${daysLeft}d ` : ''}{hoursLeft}h
        </span>
      </div>

      {/* Trade Buttons */}
      <div className="flex gap-2">
        <button
          onClick={() => onTrade('buy-yes')}
          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 rounded-lg transition-colors"
        >
          Buy YES
        </button>
        <button
          onClick={() => onTrade('buy-no')}
          className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-lg transition-colors"
        >
          Buy NO
        </button>
      </div>
    </div>
  );
}
