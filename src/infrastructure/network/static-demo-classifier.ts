import type { DownloadContext } from "../../domain/download/download-context.js";
import type { NetworkClassification } from "../../domain/network/network-classification.js";
import type { NetworkClassifier } from "../../domain/network/network-classifier.js";
import type { KeyValueStorage } from "../chrome/chrome-storage-adapter.js";

const DEMO_MODE_STORAGE_KEY = "demoMode";
const DEMO_NETWORK_QUERY_KEY = "demoNetwork";

type DemoNetworkType = "internal" | "external" | "unknown";

function isDemoNetworkType(value: string | null): value is DemoNetworkType {
  return value === "internal" || value === "external" || value === "unknown";
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export class StaticDemoClassifier implements NetworkClassifier {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly fallback: NetworkClassifier
  ) {}

  async classify(context: DownloadContext): Promise<NetworkClassification> {
    const demoMode = await this.storage.get<boolean>(DEMO_MODE_STORAGE_KEY);
    if (demoMode !== true) {
      return this.fallback.classify(context);
    }

    let parsedUrl: URL;
    try {
      // Demo classification is accepted only from the original localhost
      // launcher URL. Redirect destinations must never control this value.
      parsedUrl = new URL(context.url);
    } catch {
      return {
        type: "unknown",
        strategy: "static-demo",
        reasonCode: "DEMO_INVALID_DOWNLOAD_URL"
      };
    }

    if (!isLoopbackHostname(parsedUrl.hostname)) {
      return this.fallback.classify(context);
    }

    const requestedType = parsedUrl.searchParams.get(DEMO_NETWORK_QUERY_KEY);
    if (!isDemoNetworkType(requestedType)) {
      return {
        type: "unknown",
        strategy: "static-demo",
        hostname: parsedUrl.hostname,
        reasonCode: "DEMO_NETWORK_TYPE_NOT_PROVIDED"
      };
    }

    return {
      type: requestedType,
      strategy: "static-demo",
      hostname: parsedUrl.hostname,
      reasonCode: `DEMO_${requestedType.toLocaleUpperCase("en-US")}_NETWORK`
    };
  }
}
