import { resolveFilename } from "../shared/filename-utils.js";
import { getSafeUrlDetails } from "../shared/url-utils.js";
export class EventLogService {
    repository;
    constructor(repository) {
        this.repository = repository;
    }
    async record(context, decision, decisionDurationMs, operationError) {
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
        const event = {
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
