import * as dotenv from 'dotenv';
import { OGComputeClient } from '../shared/compute';
import { OG_CHAIN_RPC, COMPUTE_PROVIDER_ADDRESS } from '../shared/config';

dotenv.config();

async function testCompute() {
  console.log('=== 0G Compute Diagnostic Test ===\n');

  const privateKey = process.env.PRIVATE_KEY_ODDS_MAKER || process.env.PRIVATE_KEY_ORACLE;

  if (!privateKey) {
    console.error('No private key found. Set PRIVATE_KEY_ODDS_MAKER or PRIVATE_KEY_ORACLE');
    process.exit(1);
  }

  const client = new OGComputeClient(privateKey);

  try {
    // Test 1: Initialize client
    console.log('1. Initializing 0G Compute client...');
    await client.initialize();
    console.log('   Client initialized successfully');

    // Test 2: Get provider metadata
    console.log('\n2. Getting provider metadata...');
    const provider = await client.getProviderMetadata();
    console.log('   Provider address:', provider.address);
    console.log('   Provider URL:', provider.url);
    console.log('   Model:', provider.model);

    // Test 3: Generate odds
    console.log('\n3. Generating odds for test question...');
    const oddsResult = await client.generateOdds(
      'Will Bitcoin reach $100,000 by end of 2026?',
      'Current BTC price: $65,000. Historical halving cycles suggest significant rallies.'
    );
    console.log('   Generated odds:', oddsResult.odds, '%');
    console.log('   Confidence:', oddsResult.confidence, '%');
    console.log('   Reasoning:', oddsResult.reasoning);

    // Test 4: Analyze resolution
    console.log('\n4. Analyzing resolution for test question...');
    const resolutionResult = await client.analyzeResolution(
      'Will it rain tomorrow in New York?',
      'Weather forecast shows 80% chance of precipitation. Radar indicates approaching storm system.'
    );
    console.log('   Resolution outcome:', resolutionResult.outcome ? 'YES' : 'NO');
    console.log('   Confidence:', resolutionResult.confidence, '%');
    console.log('   Reasoning:', resolutionResult.reasoning);

    // Test 5: Multiple odds generations
    console.log('\n5. Testing multiple odds generations...');
    const questions = [
      'Will Ethereum flip Bitcoin by market cap?',
      'Will AI surpass human intelligence by 2030?',
      'Will Mars colonization begin before 2035?'
    ];

    for (const question of questions) {
      const result = await client.generateOdds(question);
      console.log(`   ${question.substring(0, 50)}... => ${result.odds}%`);
    }

    console.log('\n=== All 0G Compute tests passed! ===');
  } catch (error) {
    console.error('\n=== 0G Compute test failed ===');
    console.error(error);
    process.exit(1);
  }
}

testCompute();
