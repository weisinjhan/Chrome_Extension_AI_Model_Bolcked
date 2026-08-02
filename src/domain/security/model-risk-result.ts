export interface ModelRiskResult {
  readonly type: "safe" | "blocked" | "unknown";
  readonly reasonCode: string;
  readonly matchedExtension?: string;
}
