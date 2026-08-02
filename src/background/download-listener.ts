import type { DownloadGuardService } from "../application/download-guard-service.js";
import type {
  EventLogService,
  LoggedOperationError
} from "../application/event-log-service.js";
import type { DownloadContext } from "../domain/download/download-context.js";
import type { DownloadDecision } from "../domain/download/download-decision.js";
import type { DownloadController } from "../infrastructure/chrome/chrome-download-adapter.js";
import type { StorageEventRepository } from "../infrastructure/logging/storage-event-repository.js";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown Chrome API error";
}

function optionalText(value: string | undefined): string | undefined {
  return value === undefined || value.length === 0 ? undefined : value;
}

function buildContext(item: chrome.downloads.DownloadItem): DownloadContext {
  const finalUrl = optionalText(item.finalUrl);
  const filename = optionalText(item.filename);
  const mime = optionalText(item.mime);
  const referrer = optionalText(item.referrer);
  const totalBytes = item.totalBytes >= 0 ? item.totalBytes : undefined;

  return {
    downloadId: item.id,
    url: item.url,
    ...(finalUrl === undefined ? {} : { finalUrl }),
    ...(filename === undefined ? {} : { filename }),
    ...(mime === undefined ? {} : { mime }),
    ...(referrer === undefined ? {} : { referrer }),
    ...(totalBytes === undefined ? {} : { totalBytes }),
    startedAt: item.startTime
  };
}

export class DownloadListener {
  constructor(
    private readonly guard: DownloadGuardService,
    private readonly controller: DownloadController,
    private readonly repository: StorageEventRepository,
    private readonly eventLog: EventLogService
  ) {}

  register(): void {
    chrome.downloads.onCreated.addListener((item) => {
      void this.handle(item).catch(() => {
        // Final containment guard: per-operation failures are logged when storage is available.
      });
    });
  }

  private async handle(item: chrome.downloads.DownloadItem): Promise<void> {
    if (!(await this.repository.claim(item.id))) {
      return;
    }

    const context = buildContext(item);
    let pauseSucceeded = false;
    let operationError: LoggedOperationError | undefined;

    try {
      await this.controller.pause(item.id);
      pauseSucceeded = true;
    } catch (error) {
      operationError = {
        reasonCode: "DOWNLOAD_PAUSE_FAILED",
        message: errorMessage(error)
      };
    }

    const decisionStartedAt = performance.now();
    const decision = await this.guard.evaluate(context);
    const decisionDurationMs = Math.max(0, performance.now() - decisionStartedAt);
    operationError = await this.applyDecision(
      item.id,
      decision,
      pauseSucceeded,
      operationError
    );

    await this.eventLog.record(context, decision, decisionDurationMs, operationError);
    await this.repository.complete(item.id, decision.action);
  }

  private async applyDecision(
    downloadId: number,
    decision: DownloadDecision,
    pauseSucceeded: boolean,
    priorError: LoggedOperationError | undefined
  ): Promise<LoggedOperationError | undefined> {
    if (decision.action === "allow") {
      if (!pauseSucceeded) {
        return priorError;
      }

      try {
        await this.controller.resume(downloadId);
        return priorError;
      } catch (error) {
        return { reasonCode: "DOWNLOAD_RESUME_FAILED", message: errorMessage(error) };
      }
    }

    try {
      await this.controller.cancel(downloadId);
      return priorError;
    } catch (error) {
      return { reasonCode: "DOWNLOAD_CANCEL_FAILED", message: errorMessage(error) };
    }
  }
}
