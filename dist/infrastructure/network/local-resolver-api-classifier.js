function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isClassification(value) {
    return value === "internal" || value === "external" || value === "unknown";
}
function isSafeText(value, maxLength) {
    return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}
function isValidIpv4(value) {
    const octets = value.split(".");
    if (octets.length !== 4)
        return false;
    return octets.every((octet) => {
        if (!/^(0|[1-9]\d{0,2})$/.test(octet))
            return false;
        const numeric = Number(octet);
        return numeric >= 0 && numeric <= 255;
    });
}
function parseResponse(value, expectedHostname) {
    if (!isRecord(value))
        return undefined;
    const hostname = value["downloadHostname"];
    const classification = value["classification"];
    const addresses = value["addresses"];
    const reasonCode = value["reasonCode"];
    if (hostname !== expectedHostname ||
        !isClassification(classification) ||
        !Array.isArray(addresses) ||
        addresses.length > 20 ||
        !addresses.every((address) => typeof address === "string" && isValidIpv4(address)) ||
        !isSafeText(reasonCode, 100)) {
        return undefined;
    }
    return {
        downloadHostname: hostname,
        classification,
        addresses,
        reasonCode
    };
}
function unknownResult(hostname, reasonCode) {
    return {
        type: "unknown",
        strategy: "local-resolver-api",
        ...(hostname === undefined ? {} : { hostname }),
        reasonCode
    };
}
export class LocalResolverApiClassifier {
    options;
    constructor(options) {
        this.options = options;
    }
    async classify(context) {
        let hostname;
        try {
            const parsed = new URL(context.finalUrl ?? context.url);
            hostname = parsed.hostname.toLocaleLowerCase("en-US");
            if (hostname.length === 0) {
                return unknownResult(undefined, "INVALID_DOWNLOAD_URL");
            }
        }
        catch {
            return unknownResult(undefined, "INVALID_DOWNLOAD_URL");
        }
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.options.timeoutMs);
        try {
            const response = await fetch(this.options.endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ downloadHostname: hostname }),
                cache: "no-store",
                credentials: "omit",
                redirect: "error",
                signal: controller.signal
            });
            if (!response.ok) {
                return unknownResult(hostname, "LOCAL_RESOLVER_HTTP_ERROR");
            }
            const payload = await response.json();
            const parsed = parseResponse(payload, hostname);
            if (parsed === undefined) {
                return unknownResult(hostname, "LOCAL_RESOLVER_INVALID_RESPONSE");
            }
            return {
                type: parsed.classification,
                strategy: "local-resolver-api",
                hostname,
                resolvedIps: parsed.addresses,
                reasonCode: parsed.reasonCode
            };
        }
        catch (error) {
            return unknownResult(hostname, error instanceof DOMException && error.name === "AbortError"
                ? "LOCAL_RESOLVER_TIMEOUT"
                : "LOCAL_RESOLVER_UNAVAILABLE");
        }
        finally {
            clearTimeout(timeoutId);
        }
    }
}
