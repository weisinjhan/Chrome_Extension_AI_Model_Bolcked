import type { DownloadContext } from "../../domain/download/download-context.js";
import type { ModelRiskChecker } from "../../domain/security/model-risk-checker.js";
import type { ModelRiskResult } from "../../domain/security/model-risk-result.js";
import { findMatchedExtension, resolveFilename } from "../../shared/filename-utils.js";
import type { BlockedExtensionsProvider } from "./blocked-extensions-config-loader.js";

export class ExtensionBlacklistChecker implements ModelRiskChecker {
  constructor(private readonly blockedExtensionsProvider: BlockedExtensionsProvider) {}

  async check(context: DownloadContext): Promise<ModelRiskResult> {
    const filename = resolveFilename(context);
    const blockedExtensions = await this.blockedExtensionsProvider.getBlockedExtensions();
    const matchedExtension = findMatchedExtension(filename, blockedExtensions);

    if (matchedExtension === undefined) {
      return {
        type: "safe",
        reasonCode: filename === undefined ? "FILENAME_NOT_AVAILABLE" : "MODEL_EXTENSION_NOT_MATCHED"
      };
    }

    return {
      type: "blocked",
      reasonCode: "MODEL_EXTENSION_MATCHED",
      matchedExtension
    };
  }
}
