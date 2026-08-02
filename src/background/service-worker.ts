import { DownloadGuardService } from "../application/download-guard-service.js";
import { EventLogService } from "../application/event-log-service.js";
import { ChromeDownloadAdapter } from "../infrastructure/chrome/chrome-download-adapter.js";
import { ChromeStorageAdapter } from "../infrastructure/chrome/chrome-storage-adapter.js";
import { StorageEventRepository } from "../infrastructure/logging/storage-event-repository.js";
import { MockNetworkClassifier } from "../infrastructure/network/mock-network-classifier.js";
import { StaticDemoClassifier } from "../infrastructure/network/static-demo-classifier.js";
import { PackagedBlockedExtensionsConfigLoader } from "../infrastructure/security/blocked-extensions-config-loader.js";
import { ExtensionBlacklistChecker } from "../infrastructure/security/extension-blacklist-checker.js";
import { MAX_LOG_RECORDS } from "../shared/constants.js";
import { registerDemoMessageHandler } from "./demo-message-handler.js";
import { DownloadListener } from "./download-listener.js";

const storage = new ChromeStorageAdapter();
registerDemoMessageHandler(storage);
const repository = new StorageEventRepository(storage, MAX_LOG_RECORDS);
const guard = new DownloadGuardService(
  new StaticDemoClassifier(storage, new MockNetworkClassifier()),
  new ExtensionBlacklistChecker(new PackagedBlockedExtensionsConfigLoader())
);

new DownloadListener(
  guard,
  new ChromeDownloadAdapter(),
  repository,
  new EventLogService(repository)
).register();
