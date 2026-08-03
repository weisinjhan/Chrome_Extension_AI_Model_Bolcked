import type { DownloadContext } from "../../domain/download/download-context.js";
import type { NetworkClassification } from "../../domain/network/network-classification.js";
import type { NetworkClassifier } from "../../domain/network/network-classifier.js";

type ClassificationType = NetworkClassification["type"];

interface LocalResolverResponse {
  readonly downloadHostname: string;
  readonly classification: ClassificationType;
  readonly addresses: readonly string[];
  readonly reasonCode: string;
}

export interface LocalResolverApiClassifierOptions {
  readonly endpoint: string;
  readonly timeoutMs: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isClassification(value: unknown): value is ClassificationType {
  return value === "internal" || value === "external" || value === "unknown";
}

function isSafeText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}

function isValidIpv4(value: string): boolean {
  const octets = value.split(".");
  if (octets.length !== 4) return false;
  return octets.every((octet) => {
    if (!/^(0|[1-9]\d{0,2})$/.test(octet)) return false;
    const numeric = Number(octet);
    return numeric >= 0 && numeric <= 255;
  });
}

function parseResponse(value: unknown, expectedHostname: string): LocalResolverResponse | undefined {
  if (!isRecord(value)) return undefined;
  const hostname = value["downloadHostname"];
  const classification = value["classification"];
  const addresses = value["addresses"];
  const reasonCode = value["reasonCode"];
  if (hostname !== expectedHostname ||
      !isClassification(classification) ||
      !Array.isArray(addresses) ||
      addresses.length > 20 ||
      !addresses.every((address): address is string => typeof address === "string" && isValidIpv4(address)) ||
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

function unknownResult(hostname: string | undefined, reasonCode: string): NetworkClassification {
  return {
    type: "unknown",
    strategy: "local-resolver-api",
    ...(hostname === undefined ? {} : { hostname }),
    reasonCode
  };
}

export class LocalResolverApiClassifier implements NetworkClassifier {
  constructor(private readonly options: LocalResolverApiClassifierOptions) {}

  async classify(context: DownloadContext): Promise<NetworkClassification> {
    let hostname: string;
    try {
      const parsed = new URL(context.finalUrl ?? context.url);
      hostname = parsed.hostname.toLocaleLowerCase("en-US");
      if (hostname.length === 0) {
        return unknownResult(undefined, "INVALID_DOWNLOAD_URL");
      }
    } catch {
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

      const payload: unknown = await response.json();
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
    } catch (error) {
      return unknownResult(
        hostname,
        error instanceof DOMException && error.name === "AbortError"
          ? "LOCAL_RESOLVER_TIMEOUT"
          : "LOCAL_RESOLVER_UNAVAILABLE"
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }
}