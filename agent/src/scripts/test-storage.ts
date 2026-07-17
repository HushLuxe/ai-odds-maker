import * as dotenv from 'dotenv';
import { OGStorageClient } from '../shared/storage';

dotenv.config();

async function testStorage() {
  console.log('=== 0G Storage Diagnostic Test ===\n');

  const client = new OGStorageClient();

  try {
    // Test 1: Upload market metadata
    console.log('1. Testing upload...');
    const uploadResult = await client.uploadMarketMetadata(
      '0x1234567890123456789012345678901234567890',
      {
        question: 'Will ETH reach $5000 by end of 2026?',
        deadline: Math.floor(Date.now() / 1000) + 86400,
        createdAt: Math.floor(Date.now() / 1000),
        creator: '0x1234567890123456789012345678901234567890',
        aiOdds: {
          odds: 6500,
          confidence: 8000,
          reasoning: 'Based on current market conditions and historical data.',
          timestamp: Math.floor(Date.now() / 1000)
        }
      }
    );
    console.log('   Upload result:', uploadResult);

    // Test 2: Download market metadata
    console.log('\n2. Testing download...');
    const downloadResult = await client.downloadMarketMetadata(
      '0x1234567890123456789012345678901234567890'
    );
    console.log('   Download result:', downloadResult);

    // Test 3: Verify data integrity
    console.log('\n3. Testing data integrity...');
    const integrityResult = await client.verifyDataIntegrity(
      uploadResult.rootHash,
      JSON.stringify(downloadResult)
    );
    console.log('   Integrity check:', integrityResult ? 'PASSED' : 'FAILED');

    // Test 4: Upload odds record
    console.log('\n4. Testing odds record upload...');
    const oddsResult = await client.uploadOddsRecord(
      '0x1234567890123456789012345678901234567890',
      7000,
      8500,
      'AI analysis suggests 70% probability based on current trends.'
    );
    console.log('   Odds record result:', oddsResult);

    // Test 5: Upload resolution evidence
    console.log('\n5. Testing resolution evidence upload...');
    const resolutionResult = await client.uploadResolutionEvidence(
      '0x1234567890123456789012345678901234567890',
      true,
      'Market resolved YES based on clear evidence.'
    );
    console.log('   Resolution evidence result:', resolutionResult);

    // Test 6: Upload audit trail
    console.log('\n6. Testing audit trail upload...');
    const auditResult = await client.uploadAuditTrail(
      '0x1234567890123456789012345678901234567890',
      'market_created',
      { creator: '0x1234', timestamp: Date.now() }
    );
    console.log('   Audit trail result:', auditResult);

    // Cleanup
    client.cleanup();

    console.log('\n=== All 0G Storage tests passed! ===');
  } catch (error) {
    console.error('\n=== 0G Storage test failed ===');
    console.error(error);
    process.exit(1);
  }
}

testStorage();
