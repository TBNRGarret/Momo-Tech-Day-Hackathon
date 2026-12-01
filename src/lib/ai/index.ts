import { BedrockAIProvider } from "./bedrock-client";
import { HeuristicFallbackProvider } from "./heuristic-fallback";
import { IAIProvider } from "./types";

class AIProviderFacade implements IAIProvider {
  private primary: BedrockAIProvider;
  private fallback: HeuristicFallbackProvider;

  constructor() {
    this.primary = new BedrockAIProvider();
    this.fallback = new HeuristicFallbackProvider();
  }

  get name(): string {
    return this.primary.isAvailable() ? this.primary.name : this.fallback.name;
  }

  isAvailable(): boolean {
    return true;
  }

  async evaluateCoercionRisk(payload: any) {
    if (this.primary.isAvailable()) {
      try {
        console.log("⚡ [AI Core] Calling AWS Bedrock...");
        return await this.primary.evaluateCoercionRisk(payload);
      } catch (err) {
        console.warn("⚠️ [AI Core] Bedrock error, falling back to local cognitive engine:", err);
      }
    }
    return await this.fallback.evaluateCoercionRisk(payload);
  }

  async generateSocraticInquiry(payload: any, evaluation: any) {
    if (this.primary.isAvailable()) {
      try {
        const result = await this.primary.generateSocraticInquiry(payload, evaluation);
        if (result) return result;
      } catch (err) {
        console.warn("⚠️ [AI Core] Bedrock error on Socratic generation, using fallback:", err);
      }
    }
    return await this.fallback.generateSocraticInquiry(payload, evaluation);
  }

  async compileNaturalLanguagePolicy(naturalText: string) {
    if (this.primary.isAvailable()) {
      try {
        return await this.primary.compileNaturalLanguagePolicy(naturalText);
      } catch (err) {
        console.warn("⚠️ [AI Core] Bedrock policy compilation error, using fallback:", err);
      }
    }
    return await this.fallback.compileNaturalLanguagePolicy(naturalText);
  }
}

export const AIProvider = new AIProviderFacade();
export * from "./types";
