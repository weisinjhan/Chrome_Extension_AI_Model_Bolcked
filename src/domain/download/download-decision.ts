export type DownloadAction = "allow" | "block" | "error";
export type RiskClassification = "not-checked" | "safe" | "blocked" | "unknown";

export interface DownloadDecision {
  readonly action: DownloadAction;
  readonly reasonCode: string;
  readonly reasonMessage: string;
  readonly networkClassification: "internal" | "external" | "unknown";
  readonly networkReasonCode: string;
  readonly networkStrategy: string;
  readonly resolvedIps?: readonly string[];
  readonly riskClassification: RiskClassification;
  readonly matchedExtension?: string;
}
