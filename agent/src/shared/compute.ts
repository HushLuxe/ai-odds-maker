import { ethers } from 'ethers';
import { createZGComputeNetworkBroker } from '@0gfoundation/0g-compute-ts-sdk';
import { OG_CHAIN_RPC, COMPUTE_PROVIDER_ADDRESS } from './config';

// 0G Compute SDK types — minimal surface we depend on. The real broker has a
// richer API (verifyService, ledger, etc.) but we only need inference + TEE
// verification for the Wave 3 Integration Proof.
interface ComputeProvider {
  address: string;
  url: string;
  model: string;
}

interface InferenceRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  max_tokens?: number;
}

interface InferenceResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
  id?: string;
}

/** TEE proof envelope returned from every real 0G Compute inference. */
export interface TeeProofEnvelope {
  providerAddress: string;
  chatId: string | null;
  verified: boolean; // result of broker.inference.processResponse
  model: string;
  fetchedAt: number;
}

interface OddsResult {
  odds: number;
  confidence: number;
  reasoning: string;
  proof: TeeProofEnvelope;
}

interface ResolutionResult {
  outcome: boolean;
  confidence: number;
  reasoning: string;
  proof: TeeProofEnvelope;
}

// 0G Compute client — wires every inference through the real
// @0gfoundation/0g-compute-ts-sdk broker. Replaces the earlier mock client
// that returned getMockResponse(). The TEE attestation is captured per call
// via the ZG-Res-Key header and verified via broker.inference.processResponse.
//
// Funding model: depositFund() top-ups the main ledger; transferFund() moves
// 0G into the per-provider sub-account (minimum 1 0G) and auto-acknowledges
// the provider's TEE signer on-chain. We auto-fund on initialize() if the
// sub-account balance is below the minimum.
export class OGComputeClient {
  private provider: ethers.JsonRpcProvider;
  private signer: ethers.Wallet;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private broker: any | null = null;
  private providerAddress: string;

  constructor(privateKey: string) {
    this.provider = new ethers.JsonRpcProvider(OG_CHAIN_RPC);
    this.signer = new ethers.Wallet(privateKey, this.provider);
    this.providerAddress = COMPUTE_PROVIDER_ADDRESS;
  }

  // Initialize the broker + ensure the provider sub-account has funds.
  // Flow per 0G Compute docs:
  //   1) ledger.depositFund(amount) — creates the main ledger account (if
  //      missing) + deposits 0G into it. Requires wallet balance.
  //   2) ledger.transferFund(provider, 'inference', amountWei) — moves 0G
  //      from the main ledger into the per-provider sub-account (min 1 0G)
  //      AND auto-acknowledges the provider's TEE signer on-chain.
  // We attempt both on initialize() so subsequent inference calls succeed.
  // Idempotent: if the account already exists / is funded, the calls are
  // no-ops or revert with "already exists" which we swallow.
  async initialize(): Promise<void> {
    console.log('[Compute] Initializing 0G Compute broker (real SDK)...');

    this.broker = await createZGComputeNetworkBroker(this.signer);
    console.log('[Compute] Broker created. Wallet:', this.signer.address);

    const oneOg = BigInt(1) * BigInt(10) ** BigInt(18);
    // depositFund takes a number (in whole 0G, not wei); transferFund takes
    // bigint wei. Per docs: min 3 0G for ledger creation, min 1 0G for the
    // per-provider sub-account.
    const threeOgNumber = 3;

    // 1) Create + fund the main ledger account (3 0G min per docs).
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (this.broker.ledger as any).depositFund(threeOgNumber);
      console.log('[Compute] Main ledger funded with 3 0G');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('exist')) {
        console.log('[Compute] Main ledger already exists — skipping deposit');
      } else {
        console.warn(
          '[Compute] depositFund failed (wallet may lack 3 0G balance or deposit already made):',
          msg,
        );
      }
    }

    // 2) Transfer 1 0G into the per-provider sub-account + auto-ack TEE.
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (this.broker.ledger as any).transferFund(this.providerAddress, 'inference', oneOg);
      console.log(`[Compute] Provider sub-account topped up: ${this.providerAddress}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('exist')) {
        console.log('[Compute] Provider sub-account already funded');
      } else {
        console.warn('[Compute] transferFund to provider failed:', msg);
        console.warn(
          '[Compute] Run `0g-compute-cli deposit --amount 10` + `transfer-fund --provider '
            + this.providerAddress + ' --amount 1` if inference fails with insufficient balance.',
        );
      }
    }
  }

  // Get provider metadata
  async getProviderMetadata(): Promise<ComputeProvider> {
    if (!this.broker) {
      throw new Error('[Compute] Broker not initialized — call initialize() first');
    }
    try {
      const { endpoint, model } = await this.broker.inference.getServiceMetadata(this.providerAddress);
      return { address: this.providerAddress, url: endpoint, model };
    } catch (err) {
      console.warn('[Compute] getServiceMetadata failed, falling back to defaults:', err);
      return { address: this.providerAddress, url: '', model: '' };
    }
  }

  // Generate odds using AI (real 0G Compute inference + TEE proof)
  async generateOdds(question: string, context: string = ''): Promise<OddsResult> {
    console.log('[Compute] Generating odds for:', question);
    const prompt = this.buildOddsPrompt(question, context);
    const { content, proof } = await this.runInference(prompt);
    const result = this.parseOddsResponse(content);
    console.log('[Compute] Generated odds:', result.odds, 'confidence:', result.confidence,
      'TEE verified:', proof.verified);
    return { ...result, proof };
  }

  // Analyze market resolution (real 0G Compute inference + TEE proof)
  async analyzeResolution(question: string, evidence: string): Promise<ResolutionResult> {
    console.log('[Compute] Analyzing resolution for:', question);
    const prompt = this.buildResolutionPrompt(question, evidence);
    const { content, proof } = await this.runInference(prompt);
    const result = this.parseResolutionResponse(content);
    console.log('[Compute] Resolution outcome:', result.outcome, 'TEE verified:', proof.verified);
    return { ...result, proof };
  }

  // Run a real inference call against the configured 0G Compute provider.
  // Captures the ZG-Res-Key header + verifies the TEE signature via
  // broker.inference.processResponse. Returns the message content + proof envelope.
  private async runInference(prompt: string): Promise<{ content: string; proof: TeeProofEnvelope }> {
    if (!this.broker) {
      throw new Error('[Compute] Broker not initialized — call initialize() first');
    }

    const { endpoint, model } = await this.broker.inference.getServiceMetadata(this.providerAddress);
    const headers = await this.broker.inference.getRequestHeaders(this.providerAddress);

    const body: InferenceRequest = {
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      max_tokens: 800,
    };

    const response = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`[Compute] Inference HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const data = (await response.json()) as InferenceResponse;
    const content = data.choices?.[0]?.message?.content ?? '';

    // Capture chatID for TEE verification. Header first; fall back to body.id.
    const chatId =
      response.headers.get('ZG-Res-Key') ??
      response.headers.get('zg-res-key') ??
      data.id ??
      null;

    let verified = false;
    if (chatId) {
      try {
        verified = await this.broker.inference.processResponse(this.providerAddress, chatId);
        console.log(`[Compute] TEE processResponse(${chatId}) => ${verified}`);
      } catch (err) {
        console.warn('[Compute] processResponse threw (proof still recorded):', err);
        verified = false;
      }
    } else {
      console.warn('[Compute] No ZG-Res-Key header in response — TEE verification skipped');
    }

    return {
      content,
      proof: {
        providerAddress: this.providerAddress,
        chatId,
        verified,
        model,
        fetchedAt: Date.now(),
      },
    };
  }

  private buildOddsPrompt(question: string, context: string): string {
    return `You are an AI odds generator for prediction markets.

Analyze the following question and provide probability odds (0-100%) with confidence level.

Question: ${question}

${context ? `Additional Context: ${context}` : ''}

Provide your response in this exact JSON format:
{
  "odds": <number 0-100>,
  "confidence": <number 0-100>,
  "reasoning": "<your analysis and reasoning>"
}

Consider:
- Current market conditions
- Historical data
- Recent news and events
- Statistical probabilities
- Expert opinions

Be precise and provide clear reasoning for your odds.`;
  }

  private buildResolutionPrompt(question: string, evidence: string): string {
    return `You are an AI oracle for prediction market resolution.

Analyze the evidence and determine if the market should resolve YES or NO.

Question: ${question}

Evidence: ${evidence}

Provide your response in this exact JSON format:
{
  "outcome": <true for YES, false for NO>,
  "confidence": <number 0-100>,
  "reasoning": "<your analysis and reasoning>"
}

Be certain and provide clear reasoning based on the evidence.`;
  }

  private parseOddsResponse(response: string): { odds: number; confidence: number; reasoning: string } {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in response');
      const result = JSON.parse(jsonMatch[0]);
      return {
        odds: Math.min(100, Math.max(0, result.odds || 50)),
        confidence: Math.min(100, Math.max(0, result.confidence || 50)),
        reasoning: result.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      console.error('[Compute] Error parsing odds response:', error);
      return { odds: 50, confidence: 50, reasoning: 'Failed to parse AI response' };
    }
  }

  private parseResolutionResponse(response: string): { outcome: boolean; confidence: number; reasoning: string } {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in response');
      const result = JSON.parse(jsonMatch[0]);
      return {
        outcome: result.outcome ?? true,
        confidence: Math.min(100, Math.max(0, result.confidence || 50)),
        reasoning: result.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      console.error('[Compute] Error parsing resolution response:', error);
      return { outcome: true, confidence: 50, reasoning: 'Failed to parse AI response' };
    }
  }
}

// Singleton instance
let computeClient: OGComputeClient | null = null;

export function getComputeClient(privateKey: string): OGComputeClient {
  if (!computeClient) {
    computeClient = new OGComputeClient(privateKey);
  }
  return computeClient;
}
