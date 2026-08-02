import { findMatchedExtension, resolveFilename } from "../../shared/filename-utils.js";
export class ExtensionBlacklistChecker {
    blockedExtensionsProvider;
    constructor(blockedExtensionsProvider) {
        this.blockedExtensionsProvider = blockedExtensionsProvider;
    }
    async check(context) {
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
