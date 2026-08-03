import { DownloadGuardService } from "../application/download-guard-service.js";
import { EventLogService } from "../application/event-log-service.js";
import { ChromeDownloadAdapter } from "../infrastructure/chrome/chrome-download-adapter.js";
import { ChromeStorageAdapter } from "../infrastructure/chrome/chrome-storage-adapter.js";
import { StorageEventRepository } from "../infrastructure/logging/storage-event-repository.js";
import { LocalResolverApiClassifier } from "../infrastructure/network/local-resolver-api-classifier.js";
import { PackagedBlockedExtensionsConfigLoader } from "../infrastructure/security/blocked-extensions-config-loader.js";
import { ExtensionBlacklistChecker } from "../infrastructure/security/extension-blacklist-checker.js";
import { MAX_LOG_RECORDS } from "../shared/constants.js";
import { DownloadListener } from "./download-listener.js";

const storage = new ChromeStorageAdapter();
const repository = new StorageEventRepository(storage, MAX_LOG_RECORDS);
const guard = new DownloadGuardService(
  new LocalResolverApiClassifier({
    endpoint: "http://127.0.0.1:17831/api/v1/network/classify",
    timeoutMs: 2000
  }),
  new ExtensionBlacklistChecker(new PackagedBlockedExtensionsConfigLoader())
);

new DownloadListener(
  guard,
  new ChromeDownloadAdapter(),
  repository,
  new EventLogService(repository)
).register();
