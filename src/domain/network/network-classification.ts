export interface NetworkClassification {
  readonly type: "internal" | "external" | "unknown";
  readonly strategy: string;
  readonly hostname?: string;
  readonly resolvedIps?: readonly string[];
  readonly reasonCode: string;
}
