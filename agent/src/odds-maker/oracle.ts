import { ethers } from 'ethers';
import { oracleWallet, provider, FACTORY_ADDRESS } from '../shared/config';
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
  'function getAmmState(address trader) view returns (uint256 yesReserve, uint256 noReserve, uint256 userYesShares, uint256 userNoShares, uint256 yesPrice, uint256 noPrice)'
];

interface MarketInfo {
  address: string;
  question: string;
  deadline: bigint;
  createdAt: bigint;
  creator: string;
}

class OracleAgent {
  private computeClient;
  private storageClient;
  private factory: ethers.Contract;
  private isRunning: boolean = false;
  private pollingInterval: NodeJS.Timeout | null = null;

  constructor() {
    if (!oracleWallet) {
      throw new Error('PRIVATE_KEY_ORACLE not set');
    }

    this.computeClient = getComputeClient(process.env.PRIVATE_KEY_ORACLE!);
    this.storageClient = getStorageClient();
    this.factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, oracleWallet);
  }

  async start(): Promise<void> {
    console.log('[Oracle] Starting oracle agent...');

    if (!FACTORY_ADDRESS) {
      console.error('[Oracle] FACTORY_ADDRESS not set');
      return;
    }

    // Initialize 0G Compute
    await this.computeClient.initialize();

    this.isRunning = true;

    // Start monitoring loop
    this.pollingInterval = setInterval(() => this.monitorMarkets(), 60000); // Every 60 seconds

    // Initial scan
    await this.monitorMarkets();

    console.log('[Oracle] Agent started successfully');
  }

  stop(): void {
    console.log('[Oracle] Stopping oracle agent...');
    this.isRunning = false;

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    this.storageClient.cleanup();
    console.log('[Oracle] Agent stopped');
  }

  private async monitorMarkets(): Promise<void> {
    if (!this.isRunning) return;

    try {
      console.log('[Oracle] Scanning for markets to resolve...');

      const activeMarkets = await this.factory.getActiveMarkets() as MarketInfo[];
      const currentTime = Math.floor(Date.now() / 1000);

      for (const market of activeMarkets) {
        // Check if market deadline has passed
        if (Number(market.deadline) <= currentTime) {
          console.log(`[Oracle] Market ${market.address} is past deadline, attempting resolution`);
          await this.resolveMarket(market);
        }
      }
    } catch (error) {
      console.error('[Oracle] Error monitoring markets:', error);
    }
  }

  private async resolveMarket(market: MarketInfo): Promise<void> {
    try {
      const marketContract = new ethers.Contract(market.address, MARKET_ABI, oracleWallet);

      // Get current state
      const state = await marketContract.market();
      if (state.state !== 0) {
        // Already resolved or cancelled
        return;
      }

      console.log(`[Oracle] Resolving market: ${market.question}`);

      // Gather evidence from storage
      const metadata = await this.storageClient.downloadMarketMetadata(market.address);
      const evidence = metadata ? JSON.stringify(metadata) : 'No additional evidence available';

      // Use 0G Compute to analyze resolution
      const resolutionResult = await this.computeClient.analyzeResolution(
        market.question,
        evidence
      );

      console.log(`[Oracle] Resolution outcome: ${resolutionResult.outcome}`);
      console.log(`[Oracle] Confidence: ${resolutionResult.confidence}%`);
      console.log(`[Oracle] Reasoning: ${resolutionResult.reasoning}`);

      // Upload resolution evidence to 0G Storage
      await this.storageClient.uploadResolutionEvidence(
        market.address,
        resolutionResult.outcome,
        resolutionResult.reasoning
      );

      // Upload audit trail
      await this.storageClient.uploadAuditTrail(
        market.address,
        'resolution',
        {
          outcome: resolutionResult.outcome,
          confidence: resolutionResult.confidence,
          reasoning: resolutionResult.reasoning
        }
      );

      // Note: In production, this would call oracle.resolveMarket() on-chain
      // For now, we just log the resolution
      console.log(`[Oracle] Market ${market.address} resolved as ${resolutionResult.outcome ? 'YES' : 'NO'}`);

    } catch (error) {
      console.error(`[Oracle] Error resolving market ${market.address}:`, error);
    }
  }
}

// Main entry point
async function main() {
  const agent = new OracleAgent();

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n[Oracle] Received SIGINT, shutting down...');
    agent.stop();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n[Oracle] Received SIGTERM, shutting down...');
    agent.stop();
    process.exit(0);
  });

  await agent.start();
}

main().catch(console.error);
