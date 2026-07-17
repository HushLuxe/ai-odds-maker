import { ethers } from 'ethers';
import { OG_CHAIN_RPC, COMPUTE_PROVIDER_ADDRESS, COMPUTE_REQUIRE_TEE } from './config';

// 0G Compute SDK types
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
}

// 0G Compute client
export class OGComputeClient {
  private provider: ethers.JsonRpcProvider;
  private signer: ethers.Wallet;
  private brokerAddress: string = '';
  private ledgerAddress: string = '';

  constructor(privateKey: string) {
    this.provider = new ethers.JsonRpcProvider(OG_CHAIN_RPC);
    this.signer = new ethers.Wallet(privateKey, this.provider);
  }

  // Initialize broker and ledger accounts
  async initialize(): Promise<void> {
    console.log('[Compute] Initializing 0G Compute client...');

    // In production, this would interact with 0G Compute contracts
    // For now, we'll simulate the broker setup
    this.brokerAddress = await this.signer.getAddress();
    console.log('[Compute] Broker address:', this.brokerAddress);
  }

  // Get provider metadata
  async getProviderMetadata(): Promise<ComputeProvider> {
    // In production, query 0G Compute registry
    return {
      address: COMPUTE_PROVIDER_ADDRESS,
      url: 'https://compute.0g.ai',
      model: 'gpt-4o-mini'
    };
  }

  // Generate odds using AI
  async generateOdds(question: string, context: string = ''): Promise<{
    odds: number;
    confidence: number;
    reasoning: string;
  }> {
    console.log('[Compute] Generating odds for:', question);

    const prompt = this.buildOddsPrompt(question, context);

    try {
      const response = await this.runInference(prompt);
      const result = this.parseOddsResponse(response);

      console.log('[Compute] Generated odds:', result.odds, 'confidence:', result.confidence);
      return result;
    } catch (error) {
      console.error('[Compute] Error generating odds:', error);
      throw error;
    }
  }

  // Analyze market resolution
  async analyzeResolution(question: string, evidence: string): Promise<{
    outcome: boolean;
    confidence: number;
    reasoning: string;
  }> {
    console.log('[Compute] Analyzing resolution for:', question);

    const prompt = this.buildResolutionPrompt(question, evidence);

    try {
      const response = await this.runInference(prompt);
      const result = this.parseResolutionResponse(response);

      console.log('[Compute] Resolution outcome:', result.outcome);
      return result;
    } catch (error) {
      console.error('[Compute] Error analyzing resolution:', error);
      throw error;
    }
  }

  // Run inference via 0G Compute
  private async runInference(prompt: string): Promise<string> {
    // In production, this would:
    // 1. Create broker account if needed
    // 2. Top up compute ledger
    // 3. Sign request with provider
    // 4. Verify TEE attestation if required
    // 5. Make API request to provider

    // For now, we'll use a mock response
    // Replace with actual 0G Compute SDK calls
    const mockResponse = this.getMockResponse(prompt);
    return mockResponse;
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

  private parseOddsResponse(response: string): {
    odds: number;
    confidence: number;
    reasoning: string;
  } {
    try {
      // Extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const result = JSON.parse(jsonMatch[0]);

      return {
        odds: Math.min(100, Math.max(0, result.odds || 50)),
        confidence: Math.min(100, Math.max(0, result.confidence || 50)),
        reasoning: result.reasoning || 'No reasoning provided'
      };
    } catch (error) {
      console.error('[Compute] Error parsing odds response:', error);
      return {
        odds: 50,
        confidence: 50,
        reasoning: 'Failed to parse AI response'
      };
    }
  }

  private parseResolutionResponse(response: string): {
    outcome: boolean;
    confidence: number;
    reasoning: string;
  } {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const result = JSON.parse(jsonMatch[0]);

      return {
        outcome: result.outcome ?? true,
        confidence: Math.min(100, Math.max(0, result.confidence || 50)),
        reasoning: result.reasoning || 'No reasoning provided'
      };
    } catch (error) {
      console.error('[Compute] Error parsing resolution response:', error);
      return {
        outcome: true,
        confidence: 50,
        reasoning: 'Failed to parse AI response'
      };
    }
  }

  private getMockResponse(prompt: string): string {
    // Mock response for development
    if (prompt.includes('odds')) {
      const odds = Math.floor(Math.random() * 40) + 30; // 30-70%
      const confidence = Math.floor(Math.random() * 30) + 60; // 60-90%
      return JSON.stringify({
        odds,
        confidence,
        reasoning: `Based on analysis of available data, I estimate a ${odds}% probability. Confidence: ${confidence}%. This assessment considers historical patterns and current market conditions.`
      });
    } else {
      const outcome = Math.random() > 0.5;
      return JSON.stringify({
        outcome,
        confidence: Math.floor(Math.random() * 20) + 80,
        reasoning: `Based on the evidence provided, I conclude ${outcome ? 'YES' : 'NO'} with high confidence. The evidence strongly supports this outcome.`
      });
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
