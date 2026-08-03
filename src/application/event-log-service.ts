import type { DownloadContext } from "../domain/download/download-context.js";
import type { DownloadDecision } from "../domain/download/download-decision.js";
import type { DownloadSecurityEvent } from "../domain/download/download-event.js";
import type { StorageEventRepository } from "../infrastructure/logging/storage-event-repository.js";
import { resolveFilename } from "../shared/filename-utils.js";
import { getSafeUrlDetails } from "../shared/url-utils.js";

export interface LoggedOperationError {
  readonly reasonCode: string;
  readonly message: string;
}

export class EventLogService {
  constructor(private readonly repository: StorageEventRepository) {}

  async record(
    context: DownloadContext,
    decision: DownloadDecision,
    decisionDurationMs: number,
    operationError?: LoggedOperationError
  ): Promise<void> {
    const filename = resolveFilename(context);
    const source = getSafeUrlDetails(context.url);
    const final = getSafeUrlDetails(context.finalUrl);
    const referrer = getSafeUrlDetails(context.referrer);
    const action = operationError !== undefined
      ? "error"
      : decision.action === "allow"
        ? "allowed"
        : decision.action === "block"
          ? "blocked"
          : "error";

    const event: DownloadSecurityEvent = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      downloadId: context.downloadId,
      sourceUrl: source?.sanitizedUrl ?? "INVALID_URL",
      ...(final === undefined ? {} : { finalUrl: final.sanitizedUrl }),
      ...(filename === undefined ? {} : { filename }),
      ...(decision.matchedExtension === undefined
        ? {}
        : { extension: decision.matchedExtension }),
      ...(context.mime === undefined ? {} : { mime: context.mime }),
      ...(context.totalBytes === undefined ? {} : { totalBytes: context.totalBytes }),
      ...(source?.hostname === undefined ? {} : { sourceHostname: source.hostname }),
      ...(final?.hostname === undefined ? {} : { finalHostname: final.hostname }),
      ...(referrer?.hostname === undefined ? {} : { referrerHostname: referrer.hostname }),
      startedAt: context.startedAt,
      decisionDurationMs: Math.round(decisionDurationMs * 100) / 100,
      networkType: decision.networkClassification,
      networkReasonCode: decision.networkReasonCode,
      networkStrategy: decision.networkStrategy,
      ...(decision.resolvedIps === undefined ? {} : { resolvedIps: decision.resolvedIps }),
      riskType: decision.riskClassification,
      action,
      reasonCode: operationError?.reasonCode ?? decision.reasonCode,
      ...(operationError === undefined ? {} : { errorMessage: operationError.message })
    };

    await this.repository.append(event);
  }
}
