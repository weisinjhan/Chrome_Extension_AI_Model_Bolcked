import type { RiskClassification } from "./download-decision.js";

export interface DownloadSecurityEvent {
  readonly id: string;
  readonly timestamp: string;
  readonly downloadId: number;
  readonly sourceUrl: string;
  readonly finalUrl?: string;
  readonly filename?: string;
  readonly extension?: string;
  readonly mime?: string;
  readonly totalBytes?: number;
  readonly sourceHostname?: string;
  readonly finalHostname?: string;
  readonly referrerHostname?: string;
  readonly startedAt: string;
  readonly decisionDurationMs: number;
  readonly networkType: "internal" | "external" | "unknown";
  readonly networkReasonCode: string;
  readonly networkStrategy: string;
  readonly resolvedIps?: readonly string[];
  readonly riskType: RiskClassification;
  readonly action: "allowed" | "blocked" | "error";
  readonly reasonCode: string;
  readonly errorMessage?: string;
}

export interface DownloadProcessingRecord {
  readonly state: "processing" | "completed";
  readonly updatedAt: string;
  readonly decisionAction?: "allow" | "block" | "error";
}
