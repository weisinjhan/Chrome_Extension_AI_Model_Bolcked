export class DownloadGuardService {
    networkClassifier;
    riskChecker;
    constructor(networkClassifier, riskChecker) {
        this.networkClassifier = networkClassifier;
        this.riskChecker = riskChecker;
    }
    async evaluate(context) {
        try {
            const network = await this.networkClassifier.classify(context);
            if (network.type === "internal") {
                return {
                    action: "allow",
                    reasonCode: "INTERNAL_NETWORK_ALLOWED",
                    reasonMessage: "Internal network downloads bypass regulated file type checks.",
                    networkClassification: network.type,
                    networkReasonCode: network.reasonCode,
                    networkStrategy: network.strategy,
                    ...(network.resolvedIps === undefined ? {} : { resolvedIps: network.resolvedIps }),
                    riskClassification: "not-checked"
                };
            }
            const risk = await this.riskChecker.check(context);
            if (risk.type === "blocked") {
                return {
                    action: "block",
                    reasonCode: network.type === "unknown"
                        ? "UNKNOWN_NETWORK_MODEL_BLOCKED"
                        : "EXTERNAL_MODEL_EXTENSION_BLOCKED",
                    reasonMessage: "The download matches a regulated model file type in this POC.",
                    networkClassification: network.type,
                    networkReasonCode: network.reasonCode,
                    networkStrategy: network.strategy,
                    ...(network.resolvedIps === undefined ? {} : { resolvedIps: network.resolvedIps }),
                    riskClassification: "blocked",
                    ...(risk.matchedExtension === undefined
                        ? {}
                        : { matchedExtension: risk.matchedExtension })
                };
            }
            return {
                action: "allow",
                reasonCode: "EXTERNAL_NON_MODEL_ALLOWED",
                reasonMessage: "The download does not match a regulated model file type.",
                networkClassification: network.type,
                networkReasonCode: network.reasonCode,
                networkStrategy: network.strategy,
                ...(network.resolvedIps === undefined ? {} : { resolvedIps: network.resolvedIps }),
                riskClassification: risk.type
            };
        }
        catch {
            return {
                action: "error",
                reasonCode: "DOWNLOAD_EVALUATION_FAILED",
                reasonMessage: "An unexpected policy evaluation error occurred.",
                networkClassification: "unknown",
                networkReasonCode: "NETWORK_CLASSIFICATION_FAILED",
                networkStrategy: "unavailable",
                riskClassification: "unknown"
            };
        }
    }
}
