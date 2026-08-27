import { ethers } from 'ethers';
import { oracleWallet, provider, FACTORY_ADDRESS, ORACLE_ADDRESS } from '../shared/config';
import { getComputeClient, type TeeProofEnvelope } from '../shared/compute';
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

// ABI for OddsOracle — only resolveMarket (the on-chain settle we previously
// skipped with "for now, we just log"). Only authorized; oracle wallet is
// authorised during deploy (Deploy.s.sol: oracle.authorizeAgent(oracleAddress)).
const ORACLE_ABI = [
  'function resolveMarket(address market, bool outcome, string evidence) external',
  'function authorizedAgents(address) view returns (bool)',
  'event MarketResolved(address indexed market, bool outcome, string evidence)'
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

      // Use real 0G Compute to analyze resolution (TEE-attested)
      const resolutionResult = await this.computeClient.analyzeResolution(
        market.question,
        evidence
      );
      const proof: TeeProofEnvelope = resolutionResult.proof;

      console.log(`[Oracle] Resolution outcome: ${resolutionResult.outcome}`);
      console.log(`[Oracle] Confidence: ${resolutionResult.confidence}%`);
      console.log(`[Oracle] Reasoning: ${resolutionResult.reasoning}`);
      console.log(`[Oracle] TEE verified: ${proof.verified}`);

      // Upload resolution evidence to 0G Storage (real network)
      const evidenceUpload = await this.storageClient.uploadResolutionEvidence(
        market.address,
        resolutionResult.outcome,
        resolutionResult.reasoning
      );

      // Settle on-chain via OddsOracle.resolveMarket (real tx).
      // This replaces the pre-refactor "For now, we just log the resolution" —
      // markets now actually resolve on-chain.
      let settleTxHash: string | undefined;
      if (ORACLE_ADDRESS) {
        const oracle = new ethers.Contract(ORACLE_ADDRESS, ORACLE_ABI, oracleWallet);
        const authorised = await oracle.authorizedAgents(oracleWallet!.address);
        if (!authorised) {
          console.warn(`[Oracle] Wallet ${oracleWallet!.address} not authorised on OddsOracle — skipping on-chain resolveMarket`);
        } else {
          console.log(`[Oracle] Settling on-chain via OddsOracle.resolveMarket(${market.address}, ${resolutionResult.outcome})`);
          const tx = await oracle.resolveMarket(
            market.address,
            resolutionResult.outcome,
            resolutionResult.reasoning
          );
          const receipt = await tx.wait();
          settleTxHash = receipt?.hash ?? tx.hash;
          console.log(`[Oracle] On-chain MarketResolved tx=${settleTxHash}`);
        }
      } else {
        console.warn('[Oracle] ORACLE_ADDRESS not set — on-chain resolveMarket skipped');
      }

      // Audit trail captures BOTH the 0G Storage evidence rootHash AND the
      // on-chain settle tx hash + the TEE proof envelope — verifiable end-to-end.
      await this.storageClient.uploadAuditTrail(market.address, 'market_resolved', {
        outcome: resolutionResult.outcome,
        confidence: resolutionResult.confidence,
        reasoning: resolutionResult.reasoning,
        storageRoot: evidenceUpload.rootHash,
        storageFallback: evidenceUpload.fallback,
        settleTx: settleTxHash,
        teeProof: {
          provider: proof.providerAddress,
          chatId: proof.chatId,
          verified: proof.verified,
          model: proof.model,
          fetchedAt: proof.fetchedAt,
        },
      });

      console.log(`[Oracle] Market ${market.address} resolved as ${resolutionResult.outcome ? 'YES' : 'NO'} (on-chain tx: ${settleTxHash ?? 'skipped'})`);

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
