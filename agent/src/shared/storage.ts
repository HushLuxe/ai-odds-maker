import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ethers } from 'ethers';
import { Indexer, MemData } from '@0gfoundation/0g-storage-ts-sdk';
import { OG_CHAIN_RPC, OG_INDEXER_RPC, PRIVATE_KEY_ODDS_MAKER } from './config';

// 0G Storage types
interface StorageUploadResult {
  rootHash: string;
  transactionHash: string;
  fallback: boolean; // true = local FS only (indexer unreachable); false = real 0G Storage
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

interface StorageIndex {
  // marketAddress → metadata rootHash (so we can download later by address)
  metadata: Record<string, string>;
  // marketAddress → array of odds-record rootHashes (chronological)
  oddsRecords: Record<string, string[]>;
  // marketAddress → resolution-evidence rootHash
  resolution: Record<string, string>;
  // marketAddress → array of audit-trail rootHashes (chronological)
  auditTrail: Record<string, string[]>;
}

// 0G Storage client — wires every upload through the real Indexer + MemData
// flow against the 0G Storage network. A filesystem fallback is used ONLY when
// the indexer is unreachable AND LOCAL_FS_FALLBACK=1; in that case uploads are
// stored under ~/.cache/ai-odds-maker/storage-fallback/ and flagged with
// fallback:true so they are never mistaken for real 0G Storage writes.
export class OGStorageClient {
  private indexer: Indexer;
  private signer: ethers.Wallet | null;
  private uploadDir: string; // fallback only
  private indexDir: string; // local rootHash pointer index (always used)
  private indexPath: string;
  private index: StorageIndex;
  private fallbackEnabled: boolean;

  constructor() {
    this.indexer = new Indexer(OG_INDEXER_RPC);
    this.signer = PRIVATE_KEY_ODDS_MAKER
      ? new ethers.Wallet(PRIVATE_KEY_ODDS_MAKER, new ethers.JsonRpcProvider(OG_CHAIN_RPC))
      : null;

    // Local pointer index — always present. This is NOT the data; it just
    // maps marketAddress → rootHash so we can look up the right blob on 0G
    // Storage (which is content-addressed, not key-addressed).
    this.indexDir = path.join(os.homedir(), '.cache', 'ai-odds-maker');
    this.indexPath = path.join(this.indexDir, 'storage-index.json');
    this.uploadDir = path.join(this.indexDir, 'storage-fallback');
    this.fallbackEnabled = process.env.LOCAL_FS_FALLBACK === '1';

    this.ensureDir(this.indexDir);
    this.ensureDir(this.uploadDir);
    this.index = this.loadIndex();
  }

  private ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private loadIndex(): StorageIndex {
    if (fs.existsSync(this.indexPath)) {
      try {
        return JSON.parse(fs.readFileSync(this.indexPath, 'utf-8'));
      } catch {
        // corrupt index — start fresh
      }
    }
    return { metadata: {}, oddsRecords: {}, resolution: {}, auditTrail: {} };
  }

  private saveIndex(): void {
    fs.writeFileSync(this.indexPath, JSON.stringify(this.index, null, 2));
  }

  // Upload market metadata to 0G Storage (real network call).
  async uploadMarketMetadata(
    marketAddress: string,
    metadata: StorageMetadata
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading metadata for market: ${marketAddress}`);
    const data = JSON.stringify(metadata, null, 2);
    const result = await this.uploadToNetwork(`market:${marketAddress}:metadata`, data);

    // Record the rootHash so downloadMarketMetadata(marketAddress) can fetch it
    this.index.metadata[marketAddress.toLowerCase()] = result.rootHash;
    this.saveIndex();

    console.log(`[Storage] Metadata uploaded. rootHash=${result.rootHash} fallback=${result.fallback}`);
    return result;
  }

  // Upload AI odds record
  async uploadOddsRecord(
    marketAddress: string,
    odds: number,
    confidence: number,
    reasoning: string
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading odds record for market: ${marketAddress}`);
    const data = JSON.stringify({
      odds,
      confidence,
      reasoning,
      timestamp: Date.now()
    }, null, 2);
    const result = await this.uploadToNetwork(`market:${marketAddress}:odds:${Date.now()}`, data);

    const arr = this.index.oddsRecords[marketAddress.toLowerCase()] ?? [];
    arr.push(result.rootHash);
    this.index.oddsRecords[marketAddress.toLowerCase()] = arr;
    this.saveIndex();

    console.log(`[Storage] Odds record uploaded. rootHash=${result.rootHash} fallback=${result.fallback}`);
    return result;
  }

  // Upload resolution evidence
  async uploadResolutionEvidence(
    marketAddress: string,
    outcome: boolean,
    evidence: string
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading resolution evidence for market: ${marketAddress}`);
    const data = JSON.stringify({
      outcome,
      evidence,
      timestamp: Date.now()
    }, null, 2);
    const result = await this.uploadToNetwork(`market:${marketAddress}:resolution`, data);

    this.index.resolution[marketAddress.toLowerCase()] = result.rootHash;
    this.saveIndex();

    console.log(`[Storage] Resolution evidence uploaded. rootHash=${result.rootHash} fallback=${result.fallback}`);
    return result;
  }

  // Upload audit trail
  async uploadAuditTrail(
    marketAddress: string,
    action: string,
    details: unknown
  ): Promise<StorageUploadResult> {
    console.log(`[Storage] Uploading audit trail for market: ${marketAddress}`);
    const data = JSON.stringify({
      action,
      details,
      timestamp: Date.now()
    }, null, 2);
    const result = await this.uploadToNetwork(`market:${marketAddress}:audit:${Date.now()}`, data);

    const arr = this.index.auditTrail[marketAddress.toLowerCase()] ?? [];
    arr.push(result.rootHash);
    this.index.auditTrail[marketAddress.toLowerCase()] = arr;
    this.saveIndex();

    console.log(`[Storage] Audit trail uploaded. rootHash=${result.rootHash} fallback=${result.fallback}`);
    return result;
  }

  // Download market metadata from 0G Storage (real network call).
  async downloadMarketMetadata(marketAddress: string): Promise<StorageMetadata | null> {
    console.log(`[Storage] Downloading metadata for market: ${marketAddress}`);
    const rootHash = this.index.metadata[marketAddress.toLowerCase()];
    if (!rootHash) {
      console.log(`[Storage] No metadata rootHash indexed for ${marketAddress}`);
      return null;
    }
    const data = await this.downloadFromNetwork(rootHash);
    if (!data) return null;
    try {
      return JSON.parse(data) as StorageMetadata;
    } catch (err) {
      console.error(`[Storage] Error parsing downloaded metadata for ${marketAddress}:`, err);
      return null;
    }
  }

  // Download odds history for a market (returns parsed records, latest first)
  async downloadOddsHistory(marketAddress: string): Promise<Array<{ odds: number; confidence: number; reasoning: string; timestamp: number }>> {
    console.log(`[Storage] Downloading odds history for market: ${marketAddress}`);
    const rootHashes = this.index.oddsRecords[marketAddress.toLowerCase()] ?? [];
    const records: Array<{ odds: number; confidence: number; reasoning: string; timestamp: number }> = [];
    for (const root of rootHashes) {
      const data = await this.downloadFromNetwork(root);
      if (data) {
        try {
          records.push(JSON.parse(data));
        } catch { /* skip corrupt */ }
      }
    }
    // Latest first (we appended chronologically)
    return records.reverse();
  }

  // Verify data integrity: download by rootHash and compare to expectedData.
  async verifyDataIntegrity(rootHash: string, expectedData: string): Promise<boolean> {
    console.log(`[Storage] Verifying data integrity for root hash: ${rootHash}`);
    const downloaded = await this.downloadFromNetwork(rootHash);
    if (!downloaded) return false;
    return downloaded.trim() === expectedData.trim();
  }

  // ── Real 0G Storage network operations ────────────────────────────────────

  /**
   * Upload `data` (a UTF-8 string) to the 0G Storage network via Indexer + MemData.
   * Returns the real rootHash + txHash. If the indexer is unreachable AND
   * LOCAL_FS_FALLBACK=1, writes to a local dir with fallback:true and a synthetic
   * rootHash (clearly flagged so it's never mistaken for a real network write).
   */
  private async uploadToNetwork(key: string, data: string): Promise<StorageUploadResult> {
    if (!this.signer) {
      throw new Error('[Storage] PRIVATE_KEY_ODDS_MAKER not configured — cannot sign 0G Storage upload tx');
    }

    const bytes = new TextEncoder().encode(data);
    const memData = new MemData(bytes);

    // Must populate the merkle tree before upload
    const [, treeErr] = await memData.merkleTree();
    if (treeErr !== null) {
      console.error('[Storage] merkleTree error:', treeErr);
      return this.fallbackUpload(key, data, 'merkleTree failed');
    }

    try {
      const [tx, uploadErr] = await this.indexer.upload(memData, OG_CHAIN_RPC, this.signer);
      if (uploadErr !== null) {
        console.warn('[Storage] Indexer upload returned error:', uploadErr);
        return this.fallbackUpload(key, data, `indexer upload error: ${String(uploadErr)}`);
      }
      // tx may be a single-tx or fragmented response — handle both
      if ('rootHash' in tx) {
        const single = tx as { rootHash: string; txHash: string };
        return { rootHash: single.rootHash, transactionHash: single.txHash, fallback: false };
      }
      // Fragmented (>4GB) — pull the first root; our payloads are tiny JSON so this branch shouldn't hit
      const frag = tx as { rootHashes: string[]; txHashes: string[] };
      return {
        rootHash: frag.rootHashes[0]!,
        transactionHash: frag.txHashes[0]!,
        fallback: false,
      };
    } catch (err) {
      console.error('[Storage] Real upload threw:', err);
      return this.fallbackUpload(key, data, `network error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /**
   * Download by rootHash from 0G Storage. Uses downloadToBlob with Merkle proof
   * verification enabled (withProof=true) so a malformed/corrupted blob returns
   * null rather than garbage.
   */
  private async downloadFromNetwork(rootHash: string): Promise<string | null> {
    if (rootHash.startsWith('0xLOCAL-')) {
      // Synthetic fallback rootHash — read from local dir
      return this.fallbackDownload(rootHash);
    }
    try {
      const [blob, dlErr] = await this.indexer.downloadToBlob(rootHash, { proof: true } as never);
      if (dlErr !== null) {
        console.error(`[Storage] downloadToBlob error for ${rootHash}:`, dlErr);
        return null;
      }
      // blob is a Blob; convert to text
      const text = await (blob as Blob).text();
      return text;
    } catch (err) {
      console.error(`[Storage] Real download threw for ${rootHash}:`, err);
      return null;
    }
  }

  // ── Fallback (filesystem) — clearly flagged, never silent ──────────────────

  private async fallbackUpload(key: string, data: string, reason: string): Promise<StorageUploadResult> {
    if (!this.fallbackEnabled) {
      throw new Error(`[Storage] 0G Storage upload failed and LOCAL_FS_FALLBACK is not enabled. Reason: ${reason}`);
    }
    console.warn(`[Storage][FALLBACK] Writing to local filesystem because real upload failed: ${reason}`);
    const filePath = path.join(this.uploadDir, `${key.replace(/:/g, '_')}.json`);
    fs.writeFileSync(filePath, data);
    // Synthetic rootHash so we can detect fallback downloads later
    const rootHash = `0xLOCAL-${key.replace(/[^a-zA-Z0-9]/g, '').slice(0, 56).padEnd(56, '0')}`;
    const transactionHash = `0xLOCAL-tx-${Date.now().toString(16).padStart(60, '0')}`;
    return { rootHash, transactionHash, fallback: true };
  }

  private fallbackDownload(rootHash: string): string | null {
    // rootHash format: 0xLOCAL-<sanitised-key>
    const sanitised = rootHash.replace(/^0xLOCAL-/, '');
    // search the fallback dir for a file whose sanitised name matches
    if (!fs.existsSync(this.uploadDir)) return null;
    for (const file of fs.readdirSync(this.uploadDir)) {
      if (file.replace(/\.json$/, '').replace(/_/g, '').startsWith(sanitised.slice(0, 20))) {
        return fs.readFileSync(path.join(this.uploadDir, file), 'utf-8');
      }
    }
    return null;
  }

  // Clean up fallback dir only (the index + real 0G Storage data are persistent)
  cleanup(): void {
    if (fs.existsSync(this.uploadDir)) {
      for (const file of fs.readdirSync(this.uploadDir)) {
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
