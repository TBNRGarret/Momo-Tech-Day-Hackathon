import type { CoercionEvaluation, SocraticInquiry, TransactionPayload } from "../../types/index.ts";

export interface IAIProvider {
  name: string;
  isAvailable(): boolean;
  evaluateCoercionRisk(payload: TransactionPayload): Promise<CoercionEvaluation>;
  generateSocraticInquiry(payload: TransactionPayload, evaluation: CoercionEvaluation): Promise<SocraticInquiry | null>;
  compileNaturalLanguagePolicy(naturalText: string): Promise<string>;
}
