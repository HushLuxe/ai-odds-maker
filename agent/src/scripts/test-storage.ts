import * as dotenv from 'dotenv';
import { OGStorageClient } from '../shared/storage';

dotenv.config();

async function testStorage(): Promise<void> {
  console.log('=== 0G Storage Real-Network Test ===\n');

  // LOCAL_FS_FALLBACK unset → if indexer unreachable, the client throws (correct
  // behaviour for a real-network test; we want failures to surface, not silently
  // fall back to local files).
  const client = new OGStorageClient();

  const TEST_MARKET = '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef';

  try {
    // Test 1: real upload of market metadata → expect a real 0G Storage rootHash.
    console.log('1. Uploading market metadata via real Indexer + MemData...');
    const upload = await client.uploadMarketMetadata(TEST_MARKET, {
      question: 'Will ETH reach $5000 by end of 2026?',
      deadline: Math.floor(Date.now() / 1000) + 86400,
      createdAt: Math.floor(Date.now() / 1000),
      creator: TEST_MARKET,
      aiOdds: {
        odds: 6500,
        confidence: 8000,
        reasoning: 'Real 0G Storage test: based on current market conditions and historical data.',
        timestamp: Math.floor(Date.now() / 1000),
      },
    });
    console.log('   rootHash        :', upload.rootHash);
    console.log('   transactionHash :', upload.transactionHash);
    console.log('   fallback        :', upload.fallback);
    if (upload.fallback) {
      console.warn('   ⚠️  Upload fell back to local FS — set LOCAL_FS_FALLBACK=0 and confirm network connectivity');
    }
    if (!upload.rootHash || !upload.rootHash.startsWith('0x')) {
      throw new Error(`Invalid rootHash returned: ${upload.rootHash}`);
    }
    if (upload.rootHash.startsWith('0xLOCAL-')) {
      throw new Error('Upload used local fallback despite LOCAL_FS_FALLBACK unset — refusing to count as a real-network test.');
    }

    // Test 2: real download via Indexer.downloadToBlob + Merkle proof verification
    console.log('\n2. Downloading market metadata via real Indexer.downloadToBlob...');
    const downloaded = await client.downloadMarketMetadata(TEST_MARKET);
    if (!downloaded) {
      throw new Error('Download returned null — rootHash may not be indexed on the network yet (try again in a few seconds).');
    }
    console.log('   question :', downloaded.question);
    console.log('   deadline :', downloaded.deadline);
    console.log('   aiOdds   :', downloaded.aiOdds?.odds, '@', downloaded.aiOdds?.confidence, 'confidence');
    if (downloaded.question !== 'Will ETH reach $5000 by end of 2026?') {
      throw new Error('Downloaded data mismatch — integrity check failed.');
    }

    // Test 3: integrity verification — re-download + compare
    console.log('\n3. Verifying data integrity (Merkle-proof-checked download matches expected)...');
    const integrity = await client.verifyDataIntegrity(
      upload.rootHash,
      JSON.stringify({
        question: 'Will ETH reach $5000 by end of 2026?',
        deadline: downloaded.deadline,
        createdAt: downloaded.createdAt,
        creator: TEST_MARKET,
        aiOdds: downloaded.aiOdds,
      }, null, 2),
    );
    console.log('   integrity check :', integrity ? 'PASSED ✅' : 'FAILED ❌');
    if (!integrity) throw new Error('Integrity check failed — downloaded data does not match expected.');

    // Test 4: real upload of odds record
    console.log('\n4. Uploading odds record via real Indexer...');
    const oddsUpload = await client.uploadOddsRecord(
      TEST_MARKET,
      7000,
      8500,
      'Real 0G Storage test: AI analysis suggests 70% probability based on current trends.',
    );
    console.log('   rootHash        :', oddsUpload.rootHash);
    console.log('   fallback        :', oddsUpload.fallback);
    if (oddsUpload.fallback || oddsUpload.rootHash.startsWith('0xLOCAL-')) {
      throw new Error('Odds-record upload used fallback — refusing to count.');
    }

    // Test 5: real upload of resolution evidence
    console.log('\n5. Uploading resolution evidence via real Indexer...');
    const resolutionUpload = await client.uploadResolutionEvidence(
      TEST_MARKET,
      true,
      'Real 0G Storage test: market resolved YES based on clear evidence.',
    );
    console.log('   rootHash        :', resolutionUpload.rootHash);
    console.log('   fallback        :', resolutionUpload.fallback);
    if (resolutionUpload.fallback || resolutionUpload.rootHash.startsWith('0xLOCAL-')) {
      throw new Error('Resolution-evidence upload used fallback — refusing to count.');
    }

    // Test 6: real upload of audit trail
    console.log('\n6. Uploading audit trail via real Indexer...');
    const auditUpload = await client.uploadAuditTrail(TEST_MARKET, 'test_event', {
      creator: TEST_MARKET,
      timestamp: Date.now(),
    });
    console.log('   rootHash        :', auditUpload.rootHash);
    console.log('   fallback        :', auditUpload.fallback);
    if (auditUpload.fallback || auditUpload.rootHash.startsWith('0xLOCAL-')) {
      throw new Error('Audit-trail upload used fallback — refusing to count.');
    }

    // Test 7: odds-history download (re-fetch every uploaded record by rootHash)
    console.log('\n7. Downloading odds history via real Indexer...');
    const history = await client.downloadOddsHistory(TEST_MARKET);
    console.log('   records fetched :', history.length);
    if (history.length < 1) throw new Error('Odds history came back empty — at least one record was uploaded.');
    console.log('   latest record   :', JSON.stringify(history[0]));

    console.log('\n=== ✅ All 0G Storage real-network tests passed ===');
    console.log(`   4 blobs uploaded to real 0G Storage via Indexer + MemData`);
    console.log(`   3 blobs re-downloaded via Indexer.downloadToBlob with Merkle proof verification`);
    process.exit(0);
  } catch (error) {
    console.error('\n=== ❌ 0G Storage real-network test failed ===');
    console.error(error);
    process.exit(1);
  }
}

testStorage();
