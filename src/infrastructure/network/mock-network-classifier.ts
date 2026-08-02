import type { DownloadContext } from "../../domain/download/download-context.js";
import type { NetworkClassification } from "../../domain/network/network-classification.js";
import type { NetworkClassifier } from "../../domain/network/network-classifier.js";

export class MockNetworkClassifier implements NetworkClassifier {
  async classify(context: DownloadContext): Promise<NetworkClassification> {
    let hostname: string | undefined;
    try {
      hostname = new URL(context.finalUrl ?? context.url).hostname;
    } catch {
      hostname = undefined;
    }

    return {
      type: "external",
      strategy: "static-mock-external",
      ...(hostname === undefined ? {} : { hostname }),
      reasonCode: "MOCK_EXTERNAL_NETWORK"
    };
  }
}
