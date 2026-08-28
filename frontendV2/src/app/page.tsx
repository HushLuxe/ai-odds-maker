'use client';

import { useState, useEffect } from 'react';
import { CreateMarketModal } from '../components/CreateMarketModal';
import { MarketCard } from '../components/MarketCard';
import { WalletConnect } from '../components/WalletConnect';
import type { Market } from '../lib/types';

export default function Home() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string>('');

  // Mock data for development
  useEffect(() => {
    const mockMarkets: Market[] = [
      {
        address: '0x1234567890123456789012345678901234567890',
        question: 'Will ETH reach $5000 by end of 2026?',
        deadline: Math.floor(Date.now() / 1000) + 86400 * 30,
        createdAt: Math.floor(Date.now() / 1000) - 86400,
        creator: '0xabcd...ef01',
        odds: {
          value: 65,
          confidence: 82,
          reasoning: 'Based on current market trends and historical halving cycles, ETH shows strong potential for significant price appreciation.',
          proof: {
            providerAddress: '0xa48f01287233509FD694a22Bf840225062E67836',
            chatId: '1f2dce83-94f7-4d5c-9129-00390e1a68d6',
            verified: true,
            model: 'qwen/qwen2.5-omni-7b',
            fetchedAt: Date.now() - 1000 * 60 * 5,
          },
        }
      },
      {
        address: '0x2345678901234567890123456789012345678901',
        question: 'Will Bitcoin surpass $150K in 2026?',
        deadline: Math.floor(Date.now() / 1000) + 86400 * 60,
        createdAt: Math.floor(Date.now() / 1000) - 86400 * 2,
        creator: '0x1234...5678',
        odds: {
          value: 45,
          confidence: 75,
          reasoning: 'Bitcoin historically reaches new ATH 12-18 months post-halving. Current cycle suggests potential for $150K+ but macro uncertainties remain.',
          proof: {
            providerAddress: '0xa48f01287233509FD694a22Bf840225062E67836',
            chatId: '7d74fb53-3d66-4ce0-907d-8763819c1ed7',
            verified: true,
            model: 'qwen/qwen2.5-omni-7b',
            fetchedAt: Date.now() - 1000 * 60 * 60,
          },
        }
      },
      {
        address: '0x3456789012345678901234567890123456789012',
        question: 'Will AI surpass human-level coding by 2027?',
        deadline: Math.floor(Date.now() / 1000) + 86400 * 90,
        createdAt: Math.floor(Date.now() / 1000) - 86400 * 5,
        creator: '0x9876...5432',
        odds: {
          value: 35,
          confidence: 68,
          reasoning: 'Current LLMs show impressive coding abilities but still struggle with complex system design and novel problem-solving. Timeline uncertain.',
          proof: {
            providerAddress: '0xa48f01287233509FD694a22Bf840225062E67836',
            chatId: null,
            verified: false,
            model: 'openai-fallback',
            fetchedAt: Date.now() - 1000 * 60 * 90,
          },
        }
      }
    ];
    setMarkets(mockMarkets);
  }, []);

  const handleCreateMarket = (question: string, deadline: number) => {
    // In production, this would call the factory contract
    console.log('Creating market:', question, deadline);
    setIsCreateModalOpen(false);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      {/* Header */}
      <header className="border-b border-purple-500/20 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center">
              <span className="text-xl font-bold">AI</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">AI Odds Maker</h1>
              <p className="text-xs text-purple-300">Powered by 0G</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <WalletConnect
              isConnected={isConnected}
              address={address}
              onConnect={(addr) => {
                setIsConnected(true);
                setAddress(addr);
              }}
              onDisconnect={() => {
                setIsConnected(false);
                setAddress('');
              }}
            />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-12 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-4xl font-bold text-white mb-4">
            AI-Powered Prediction Markets
          </h2>
          <p className="text-xl text-purple-200 mb-8 max-w-2xl mx-auto">
            Trade on real-world outcomes with AI-generated odds. 
            Real-time analysis, autonomous resolution, decentralized storage.
          </p>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold px-8 py-3 rounded-lg transition-colors"
          >
            Create Market
          </button>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="py-6 px-4 border-y border-purple-500/20">
        <div className="max-w-7xl mx-auto flex justify-center gap-12">
          <div className="text-center">
            <div className="text-3xl font-bold text-white">{markets.length}</div>
            <div className="text-sm text-purple-300">Active Markets</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white">$125K</div>
            <div className="text-sm text-purple-300">Total Volume</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white">85%</div>
            <div className="text-sm text-purple-300">Avg Confidence</div>
          </div>
        </div>
      </section>

      {/* Markets Grid */}
      <section className="py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-bold text-white">Active Markets</h3>
            <div className="flex gap-2">
              <button className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm">
                All
              </button>
              <button className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600">
                Trending
              </button>
              <button className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600">
                Ending Soon
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {markets.map((market) => (
              <MarketCard
                key={market.address}
                market={market}
                onTrade={(action) => console.log('Trade:', action)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-purple-500/20">
        <div className="max-w-7xl mx-auto text-center text-purple-300 text-sm">
          <p>Built on 0G Infrastructure</p>
          <p className="mt-2">
            0G Chain • 0G Compute • 0G Storage
          </p>
        </div>
      </footer>

      {/* Create Market Modal */}
      <CreateMarketModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateMarket}
      />
    </main>
  );
}
