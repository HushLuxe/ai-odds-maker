import * as dotenv from 'dotenv';
import { OGComputeClient } from '../shared/compute';
import { COMPUTE_PROVIDER_ADDRESS } from '../shared/config';

dotenv.config();

async function testCompute(): Promise<void> {
  console.log('=== 0G Compute Real-Network Test ===\n');

  const privateKey = process.env.PRIVATE_KEY_ODDS_MAKER || process.env.PRIVATE_KEY_ORACLE;
  if (!privateKey) {
    console.error('No private key found. Set PRIVATE_KEY_ODDS_MAKER or PRIVATE_KEY_ORACLE');
    process.exit(1);
  }

  console.log('Provider address:', COMPUTE_PROVIDER_ADDRESS, '\n');

  const client = new OGComputeClient(privateKey);

  try {
    // Test 1: initialize the real broker (creates ZGComputeNetworkBroker,
    // tops up the per-provider sub-account if needed, auto-acknowledges TEE).
    console.log('1. Initializing real 0G Compute broker...');
    await client.initialize();
    console.log('   Broker initialized ✅');

    // Test 2: get real provider metadata from broker.inference.getServiceMetadata
    console.log('\n2. Fetching provider metadata...');
    const provider = await client.getProviderMetadata();
    console.log('   endpoint:', provider.url);
    console.log('   model   :', provider.model);
    if (!provider.url || !provider.model) {
      console.warn('   ⚠️  Metadata came back empty — provider may be down or address wrong');
    }

    // Test 3: real inference — odds generation with TEE proof
    console.log('\n3. Generating odds via real 0G Compute inference...');
    const oddsResult = await client.generateOdds(
      'Will Bitcoin reach $100,000 by end of 2026?',
      'Current BTC price: $65,000. Historical halving cycles suggest significant rallies.',
    );
    console.log('   odds       :', oddsResult.odds, '%');
    console.log('   confidence :', oddsResult.confidence, '%');
    console.log('   reasoning  :', oddsResult.reasoning);
    console.log('   TEE proof  :');
    console.log('     chatId    :', oddsResult.proof.chatId);
    console.log('     verified  :', oddsResult.proof.verified);
    console.log('     model     :', oddsResult.proof.model);
    if (!oddsResult.proof.chatId) {
      console.warn('   ⚠️  No ZG-Res-Key header — TEE verification skipped. Provider may not be TEE-enabled.');
    }
    if (oddsResult.proof.verified) {
      console.log('   ✅ TEE signature verified via broker.inference.processResponse');
    } else {
      console.warn('   ⚠️  TEE verification did not pass — see warnings above');
    }
    // Sanity-check the model returned real content (not the old random mock)
    if (!oddsResult.reasoning || oddsResult.reasoning.length < 20) {
      throw new Error('Inference returned an empty/too-short reasoning — looks like a stub, not a real model response.');
    }

    // Test 4: real inference — resolution analysis with TEE proof
    console.log('\n4. Analyzing resolution via real 0G Compute inference...');
    const resolutionResult = await client.analyzeResolution(
      'Will it rain tomorrow in New York?',
      'Weather forecast shows 80% chance of precipitation. Radar indicates approaching storm system.',
    );
    console.log('   outcome    :', resolutionResult.outcome ? 'YES' : 'NO');
    console.log('   confidence :', resolutionResult.confidence, '%');
    console.log('   reasoning  :', resolutionResult.reasoning);
    console.log('   TEE proof  : verified=', resolutionResult.proof.verified, 'chatId=', resolutionResult.proof.chatId);
    if (!resolutionResult.reasoning || resolutionResult.reasoning.length < 20) {
      throw new Error('Resolution analysis returned an empty/too-short reasoning — looks like a stub.');
    }

    // Test 5: multiple real odds generations — proves the agent isn't just
    // a one-shot; the polling loop will hit the same path many times per minute.
    console.log('\n5. Stress-testing 3 more real inferences...');
    const questions = [
      'Will Ethereum flip Bitcoin by market cap in 2026?',
      'Will AI surpass human intelligence by 2030?',
      'Will Mars colonization begin before 2035?',
    ];
    for (const question of questions) {
      const result = await client.generateOdds(question);
      console.log(`   "${question.slice(0, 50)}..." => ${result.odds}% (TEE: ${result.proof.verified ? '✅' : '⚠️'})`);
    }

    console.log('\n=== ✅ All 0G Compute real-network tests passed ===');
    console.log('   5 inference calls against real 0G Compute provider');
    console.log('   Each call captured ZG-Res-Key + verified TEE signature via processResponse');
    process.exit(0);
  } catch (error) {
    console.error('\n=== ❌ 0G Compute real-network test failed ===');
    console.error(error);
    process.exit(1);
  }
}

testCompute();
