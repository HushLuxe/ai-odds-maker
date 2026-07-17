'use client';

import { useState } from 'react';

interface CreateMarketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (question: string, deadline: number) => void;
}

export function CreateMarketModal({ isOpen, onClose, onSubmit }: CreateMarketModalProps) {
  const [question, setQuestion] = useState('');
  const [deadlineDays, setDeadlineDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!question.trim()) return;

    setIsSubmitting(true);

    // Calculate deadline timestamp
    const deadline = Math.floor(Date.now() / 1000) + deadlineDays * 86400;

    try {
      // In production, this would call the factory contract
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate tx
      onSubmit(question, deadline);
      setQuestion('');
      setDeadlineDays(7);
    } catch (error) {
      console.error('Error creating market:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-2xl border border-purple-500/20 p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-white">Create Prediction Market</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Question Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Prediction Question
            </label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Will ETH reach $5000 by end of 2026?"
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
              required
            />
            <p className="text-xs text-gray-500 mt-2">
              Ask a clear YES/NO question that can be objectively resolved
            </p>
          </div>

          {/* Deadline Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Resolution Deadline
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[1, 7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setDeadlineDays(days)}
                  className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                    deadlineDays === days
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Market will resolve after this period ends
            </p>
          </div>

          {/* AI Notice */}
          <div className="bg-purple-900/30 border border-purple-500/20 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-sm">AI</span>
              </div>
              <div>
                <p className="text-sm text-purple-200 font-medium">AI-Powered Odds</p>
                <p className="text-xs text-purple-300/70 mt-1">
                  Our AI will automatically generate and update odds based on real-time analysis. 
                  Odds are powered by 0G Compute.
                </p>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !question.trim()}
            className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Creating Market...
              </span>
            ) : (
              'Create Market'
            )}
          </button>
        </form>

        {/* Footer Info */}
        <div className="mt-4 text-center">
          <p className="text-xs text-gray-500">
            Creating a market requires a small deposit (0.01 0G)
          </p>
        </div>
      </div>
    </div>
  );
}
