import * as fs from 'fs';
import * as path from 'path';
import { OG_INDEXER_RPC } from './config';

// 0G Storage types
interface StorageUploadResult {
  rootHash: string;
  transactionHash: string;
}

interface StorageMetadata {
  question: string;
  deadline: number;
  createdAt: number;
  creator: string;
  aiOdds?: {
    odds: number;
    confidence: number;
    reasoning: string;
    timestamp: number;
  };
}

// 0G Storage client
export class OGStorageClient {
  private indexerRpc: string;
  private uploadDir: string;

  constructor() {
    this.indexerRpc = OG_INDEXER_RPC;
    this.uploadDir = path.join(__dirname, '../../temp');
    this.ensureUploadDir();
  }

  private ensureUploadDir(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  // Upload market metadata to 0G Storage
  async uploadMarketMetadata(
    marketAddress: string,
    metadata: StorageMetadata
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading metadata for market: ${marketAddress}`);

    const key = `market:${marketAddress}:metadata`;
    const data = JSON.stringify(metadata, null, 2);

    try {
      // In production, use 0G Storage SDK
      // For now, simulate upload
      const result = await this.simulateUpload(key, data);

      console.log(`[Storage] Metadata uploaded with root hash: ${result.rootHash}`);
      return result;
    } catch (error) {
      console.error('[Storage] Error uploading metadata:', error);
      throw error;
    }
  }

  // Upload AI odds record
  async uploadOddsRecord(
    marketAddress: string,
    odds: number,
    confidence: number,
    reasoning: string
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading odds record for market: ${marketAddress}`);

    const key = `market:${marketAddress}:odds:${Date.now()}`;
    const data = JSON.stringify({
      odds,
      confidence,
      reasoning,
      timestamp: Date.now()
    }, null, 2);

    try {
      const result = await this.simulateUpload(key, data);

      console.log(`[Storage] Odds record uploaded with root hash: ${result.rootHash}`);
      return result;
    } catch (error) {
      console.error('[Storage] Error uploading odds record:', error);
      throw error;
    }
  }

  // Upload resolution evidence
  async uploadResolutionEvidence(
    marketAddress: string,
    outcome: boolean,
    evidence: string
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading resolution evidence for market: ${marketAddress}`);

    const key = `market:${marketAddress}:resolution`;
    const data = JSON.stringify({
      outcome,
      evidence,
      timestamp: Date.now()
    }, null, 2);

    try {
      const result = await this.simulateUpload(key, data);

      console.log(`[Storage] Resolution evidence uploaded with root hash: ${result.rootHash}`);
      return result;
    } catch (error) {
      console.error('[Storage] Error uploading resolution evidence:', error);
      throw error;
    }
  }

  // Upload audit trail
  async uploadAuditTrail(
    marketAddress: string,
    action: string,
    details: any
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading audit trail for market: ${marketAddress}`);

    const key = `market:${marketAddress}:audit:${Date.now()}`;
    const data = JSON.stringify({
      action,
      details,
      timestamp: Date.now()
    }, null, 2);

    try {
      const result = await this.simulateUpload(key, data);

      console.log(`[Storage] Audit trail uploaded with root hash: ${result.rootHash}`);
      return result;
    } catch (error) {
      console.error('[Storage] Error uploading audit trail:', error);
      throw error;
    }
  }

  // Download market metadata
  async downloadMarketMetadata(marketAddress: string): Promise<StorageMetadata | null> {
    console.log(`[Storage] Downloading metadata for market: ${marketAddress}`);

    const key = `market:${marketAddress}:metadata`;

    try {
      // In production, use 0G Storage SDK
      // For now, simulate download
      const data = await this.simulateDownload(key);

      if (data) {
        return JSON.parse(data) as StorageMetadata;
      }

      return null;
    } catch (error) {
      console.error('[Storage] Error downloading metadata:', error);
      return null;
    }
  }

  // Download odds history
  async downloadOddsHistory(marketAddress: string): Promise<any[]> {
    console.log(`[Storage] Downloading odds history for market: ${marketAddress}`);

    // In production, query 0G Storage indexer for all odds records
    // For now, return empty array
    return [];
  }

  // Simulate upload (replace with actual 0G Storage SDK calls)
  private async simulateUpload(key: string, data: string): Promise<StorageUploadResult> {
    // Save to local temp file for development
    const filePath = path.join(this.uploadDir, `${key.replace(/:/g, '_')}.json`);
    fs.writeFileSync(filePath, data);

    // Generate mock root hash
    const rootHash = `0x${Buffer.from(key + Date.now()).toString('hex').slice(0, 64)}`;
    const transactionHash = `0x${Buffer.from('tx' + Date.now()).toString('hex').slice(0, 64)}`;

    return {
      rootHash,
      transactionHash
    };
  }

  // Simulate download (replace with actual 0G Storage SDK calls)
  private async simulateDownload(key: string): Promise<string | null> {
    const filePath = path.join(this.uploadDir, `${key.replace(/:/g, '_')}.json`);

    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf-8');
    }

    return null;
  }

  // Verify data integrity
  async verifyDataIntegrity(rootHash: string, expectedData: string): Promise<boolean> {
    console.log(`[Storage] Verifying data integrity for root hash: ${rootHash}`);

    // In production, download and compare checksum
    // For now, return true
    return true;
  }

  // Clean up temp files
  cleanup(): void {
    if (fs.existsSync(this.uploadDir)) {
      const files = fs.readdirSync(this.uploadDir);
      for (const file of files) {
        fs.unlinkSync(path.join(this.uploadDir, file));
      }
    }
  }
}

// Singleton instance
let storageClient: OGStorageClient | null = null;

export function getStorageClient(): OGStorageClient {
  if (!storageClient) {
    storageClient = new OGStorageClient();
  }
  return storageClient;
}
