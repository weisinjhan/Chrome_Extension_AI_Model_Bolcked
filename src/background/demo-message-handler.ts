import type { KeyValueStorage } from "../infrastructure/chrome/chrome-storage-adapter.js";

interface StartDemoDownloadMessage {
  readonly type: "START_DEMO_DOWNLOAD";
  readonly launcherUrl: string;
}

interface DemoDownloadResponse {
  readonly ok: boolean;
  readonly downloadId?: number;
  readonly error?: string;
}

function isAllowedSender(sender: chrome.runtime.MessageSender): boolean {
  if (sender.id !== chrome.runtime.id || sender.url === undefined) return false;
  try {
    const url = new URL(sender.url);
    return url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      url.port === "8080";
  } catch {
    return false;
  }
}

function isStartMessage(value: unknown): value is StartDemoDownloadMessage {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return record["type"] === "START_DEMO_DOWNLOAD" && typeof record["launcherUrl"] === "string";
}

function isValidLauncher(value: string): boolean {
  try {
    const launcher = new URL(value);
    if (launcher.protocol !== "http:" ||
        (launcher.hostname !== "localhost" && launcher.hostname !== "127.0.0.1") ||
        launcher.port !== "8080" ||
        launcher.pathname !== "/redirect") {
      return false;
    }

    const network = launcher.searchParams.get("demoNetwork");
    if (network !== "internal" && network !== "external" && network !== "unknown") return false;
    const targetValue = launcher.searchParams.get("target");
    if (targetValue === null) return false;
    const target = new URL(targetValue);
    return target.protocol === "http:" || target.protocol === "https:";
  } catch {
    return false;
  }
}

export function registerDemoMessageHandler(storage: KeyValueStorage): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isAllowedSender(sender) || !isStartMessage(message) || !isValidLauncher(message.launcherUrl)) {
      return false;
    }

    void (async (): Promise<void> => {
      try {
        await storage.set("demoMode", true);
        const downloadId = await chrome.downloads.download({
          url: message.launcherUrl,
          saveAs: false
        });
        const response: DemoDownloadResponse = { ok: true, downloadId };
        sendResponse(response);
      } catch {
        const response: DemoDownloadResponse = {
          ok: false,
          error: "DEMO_DOWNLOAD_START_FAILED"
        };
        sendResponse(response);
      }
    })();
    return true;
  });
}
