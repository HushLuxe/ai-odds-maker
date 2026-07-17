import { ethers } from 'ethers';
import { oddsMakerWallet, provider, FACTORY_ADDRESS, USDT_ADDRESS } from '../shared/config';
import { getComputeClient } from '../shared/compute';
import { getStorageClient } from '../shared/storage';

// ABI for factory contract
const FACTORY_ABI = [
  'function getMarketCount() view returns (uint256)',
  'function getMarket(uint256 index) view returns (tuple(address market, string question, uint256 deadline, uint256 createdAt, address creator))',
  'function getActiveMarkets() view returns (tuple(address market, string question, uint256 deadline, uint256 createdAt, address creator)[])',
  'function isMarket(address) view returns (bool)'
];

// ABI for market contract
const MARKET_ABI = [
  'function market() view returns (tuple(string question, uint256 deadline, uint256 createdAt, address creator, uint8 state, bool outcome))',
  'function lastOdds() view returns (uint256 odds, uint256 confidence, string reasoning, uint256 timestamp)',
  'function getAmmState(address trader) view returns (uint256 yesReserve, uint256 noReserve, uint256 userYesShares, uint256 userNoShares, uint256 yesPrice, uint256 noPrice)',
  'function buyShares(bool isYes, uint256 collateralAmount, uint256 minSharesOut)',
  'function sellShares(bool isYes, uint256 sharesIn, uint256 minCollateralOut)'
];

// ABI for USDT
const USDT_ABI = [
  'function approve(address spender, uint256 amount) returns (bool)',
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)'
];

interface MarketInfo {
  address: string;
  question: string;
  deadline: bigint;
  createdAt: bigint;
  creator: string;
}

class OddsMakerAgent {
  private computeClient;
  private storageClient;
  private factory: ethers.Contract;
  private isRunning: boolean = false;
  private pollingInterval: NodeJS.Timeout | null = null;

  constructor() {
    if (!oddsMakerWallet) {
      throw new Error('PRIVATE_KEY_ODDS_MAKER not set');
    }

    this.computeClient = getComputeClient(process.env.PRIVATE_KEY_ODDS_MAKER!);
    this.storageClient = getStorageClient();
    this.factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, oddsMakerWallet);
  }

  async start(): Promise<void> {
    console.log('[OddsMaker] Starting odds maker agent...');

    if (!FACTORY_ADDRESS) {
      console.error('[OddsMaker] FACTORY_ADDRESS not set');
      return;
    }

    // Initialize 0G Compute
    await this.computeClient.initialize();

    this.isRunning = true;

    // Start monitoring loop
    this.pollingInterval = setInterval(() => this.monitorMarkets(), 30000); // Every 30 seconds

    // Initial scan
    await this.monitorMarkets();

    console.log('[OddsMaker] Agent started successfully');
  }

  stop(): void {
    console.log('[OddsMaker] Stopping odds maker agent...');
    this.isRunning = false;

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    this.storageClient.cleanup();
    console.log('[OddsMaker] Agent stopped');
  }

  private async monitorMarkets(): Promise<void> {
    if (!this.isRunning) return;

    try {
      console.log('[OddsMaker] Scanning for active markets...');

      const activeMarkets = await this.factory.getActiveMarkets() as MarketInfo[];
      console.log(`[OddsMaker] Found ${activeMarkets.length} active markets`);

      for (const market of activeMarkets) {
        await this.processMarket(market);
      }
    } catch (error) {
      console.error('[OddsMaker] Error monitoring markets:', error);
    }
  }

  private async processMarket(market: MarketInfo): Promise<void> {
    try {
      const marketContract = new ethers.Contract(market.address, MARKET_ABI, oddsMakerWallet);

      // Get current odds
      const currentOdds = await marketContract.lastOdds();
      const lastOddsTime = Number(currentOdds.timestamp);

      // Check if odds need updating (every 5 minutes or if never set)
      const fiveMinutesAgo = Math.floor(Date.now() / 1000) - 300;
      if (lastOddsTime > fiveMinutesAgo && lastOddsTime > 0) {
        console.log(`[OddsMaker] Market ${market.address} odds are recent, skipping`);
        return;
      }

      console.log(`[OddsMaker] Processing market: ${market.question}`);

      // Get context from AMM state
      const ammState = await marketContract.getAmmState(ethers.ZeroAddress);
      const yesReserve = Number(ammState.yesReserve) / 1e18;
      const noReserve = Number(ammState.noReserve) / 1e18;

      const context = `Current AMM state: YES reserve $${yesReserve.toFixed(2)}, NO reserve $${noReserve.toFixed(2)}`;

      // Generate odds using 0G Compute
      const oddsResult = await this.computeClient.generateOdds(market.question, context);

      // Convert to basis points
      const oddsBps = Math.round(oddsResult.odds * 100);
      const confidenceBps = Math.round(oddsResult.confidence * 100);

      // Update on-chain (via oracle)
      // For now, we'll store in 0G Storage
      await this.storageClient.uploadOddsRecord(
        market.address,
        oddsBps,
        confidenceBps,
        oddsResult.reasoning
      );

      // Upload market metadata if not exists
      const existingMetadata = await this.storageClient.downloadMarketMetadata(market.address);
      if (!existingMetadata) {
        await this.storageClient.uploadMarketMetadata(market.address, {
          question: market.question,
          deadline: Number(market.deadline),
          createdAt: Number(market.createdAt),
          creator: market.creator,
          aiOdds: {
            odds: oddsBps,
            confidence: confidenceBps,
            reasoning: oddsResult.reasoning,
            timestamp: Math.floor(Date.now() / 1000)
          }
        });
      }

      console.log(`[OddsMaker] Updated odds for market ${market.address}: ${oddsResult.odds}%`);
    } catch (error) {
      console.error(`[OddsMaker] Error processing market ${market.address}:`, error);
    }
  }
}

// Main entry point
async function main() {
  const agent = new OddsMakerAgent();

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n[OddsMaker] Received SIGINT, shutting down...');
    agent.stop();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n[OddsMaker] Received SIGTERM, shutting down...');
    agent.stop();
    process.exit(0);
  });

  await agent.start();
}

main().catch(console.error);
