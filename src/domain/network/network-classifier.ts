import type { DownloadContext } from "../download/download-context.js";
import type { NetworkClassification } from "./network-classification.js";

export interface NetworkClassifier {
  classify(context: DownloadContext): Promise<NetworkClassification>;
}
