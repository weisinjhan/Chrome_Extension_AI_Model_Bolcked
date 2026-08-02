function errorMessage(error) {
    return error instanceof Error ? error.message : "Unknown Chrome API error";
}
function optionalText(value) {
    return value === undefined || value.length === 0 ? undefined : value;
}
function buildContext(item) {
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
    guard;
    controller;
    repository;
    eventLog;
    constructor(guard, controller, repository, eventLog) {
        this.guard = guard;
        this.controller = controller;
        this.repository = repository;
        this.eventLog = eventLog;
    }
    register() {
        chrome.downloads.onCreated.addListener((item) => {
            void this.handle(item).catch(() => {
                // Final containment guard: per-operation failures are logged when storage is available.
            });
        });
    }
    async handle(item) {
        if (!(await this.repository.claim(item.id))) {
            return;
        }
        const context = buildContext(item);
        let pauseSucceeded = false;
        let operationError;
        try {
            await this.controller.pause(item.id);
            pauseSucceeded = true;
        }
        catch (error) {
            operationError = {
                reasonCode: "DOWNLOAD_PAUSE_FAILED",
                message: errorMessage(error)
            };
        }
        const decisionStartedAt = performance.now();
        const decision = await this.guard.evaluate(context);
        const decisionDurationMs = Math.max(0, performance.now() - decisionStartedAt);
        operationError = await this.applyDecision(item.id, decision, pauseSucceeded, operationError);
        await this.eventLog.record(context, decision, decisionDurationMs, operationError);
        await this.repository.complete(item.id, decision.action);
    }
    async applyDecision(downloadId, decision, pauseSucceeded, priorError) {
        if (decision.action === "allow") {
            if (!pauseSucceeded) {
                return priorError;
            }
            try {
                await this.controller.resume(downloadId);
                return priorError;
            }
            catch (error) {
                return { reasonCode: "DOWNLOAD_RESUME_FAILED", message: errorMessage(error) };
            }
        }
        try {
            await this.controller.cancel(downloadId);
            return priorError;
        }
        catch (error) {
            return { reasonCode: "DOWNLOAD_CANCEL_FAILED", message: errorMessage(error) };
        }
    }
}
