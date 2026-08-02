import type { DownloadContext } from "../download/download-context.js";
import type { ModelRiskResult } from "./model-risk-result.js";

export interface ModelRiskChecker {
  check(context: DownloadContext): Promise<ModelRiskResult>;
}
