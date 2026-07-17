'use client';

import { useState } from 'react';

interface TradePanelProps {
  marketAddress: string;
  question: string;
  odds: {
    yes: number;
    no: number;
    confidence: number;
  };
  onTrade: (action: string, amount: number) => void;
}

export function TradePanel({ marketAddress, question, odds, onTrade }: TradePanelProps) {
  const [side, setSide] = useState<'yes' | 'no'>('yes');
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTrade = async () => {
    if (!amount || parseFloat(amount) <= 0) return;

    setIsSubmitting(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate tx
      onTrade(side === 'yes' ? 'buy-yes' : 'buy-no', parseFloat(amount));
      setAmount('');
    } catch (error) {
      console.error('Trade error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const estimatedShares = amount ? (parseFloat(amount) / (side === 'yes' ? odds.yes : odds.no) * 100).toFixed(2) : '0';

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-500/20 p-6">
      <h3 className="text-lg font-bold text-white mb-4">Trade</h3>

      {/* Side Selection */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setSide('yes')}
          className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
            side === 'yes'
              ? 'bg-green-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          YES ({odds.yes}%)
        </button>
        <button
          onClick={() => setSide('no')}
          className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
            side === 'no'
              ? 'bg-red-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          NO ({odds.no}%)
        </button>
      </div>

      {/* Amount Input */}
      <div className="mb-4">
        <label className="block text-sm text-gray-400 mb-2">Amount (USDT)</label>
        <div className="relative">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
            min="0"
            step="0.01"
          />
          <button
            onClick={() => setAmount('100')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-purple-400 hover:text-purple-300"
          >
            MAX
          </button>
        </div>
      </div>

      {/* Estimated Shares */}
      <div className="bg-gray-900/50 rounded-lg p-4 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Estimated Shares</span>
          <span className="text-white">{estimatedShares}</span>
        </div>
        <div className="flex justify-between text-sm mt-2">
          <span className="text-gray-400">Price per Share</span>
          <span className="text-white">
            ${side === 'yes' ? odds.yes : odds.no}
          </span>
        </div>
        <div className="flex justify-between text-sm mt-2">
          <span className="text-gray-400">Potential Profit</span>
          <span className="text-green-400">
            +${amount ? (parseFloat(amount) * (100 / (side === 'yes' ? odds.yes : odds.no) - 1)).toFixed(2) : '0.00'}
          </span>
        </div>
      </div>

      {/* Trade Button */}
      <button
        onClick={handleTrade}
        disabled={isSubmitting || !amount || parseFloat(amount) <= 0}
        className={`w-full py-3 rounded-lg font-semibold transition-colors ${
          side === 'yes'
            ? 'bg-green-600 hover:bg-green-700 text-white'
            : 'bg-red-600 hover:bg-red-700 text-white'
        } disabled:bg-gray-700 disabled:cursor-not-allowed`}
      >
        {isSubmitting ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Processing...
          </span>
        ) : (
          `Buy ${side.toUpperCase()} Shares`
        )}
      </button>

      {/* Info */}
      <p className="text-xs text-gray-500 mt-4 text-center">
        Trading fee: 1% • Powered by 0G Chain
      </p>
    </div>
  );
}
