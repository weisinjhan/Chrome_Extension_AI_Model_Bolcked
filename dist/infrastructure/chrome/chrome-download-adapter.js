function invoke(operation, downloadId) {
    return new Promise((resolve, reject) => {
        operation(downloadId, () => {
            const apiError = chrome.runtime.lastError;
            if (apiError !== undefined) {
                reject(new Error(apiError.message));
                return;
            }
            resolve();
        });
    });
}
export class ChromeDownloadAdapter {
    pause(downloadId) {
        return invoke(chrome.downloads.pause.bind(chrome.downloads), downloadId);
    }
    resume(downloadId) {
        return invoke(chrome.downloads.resume.bind(chrome.downloads), downloadId);
    }
    cancel(downloadId) {
        return invoke(chrome.downloads.cancel.bind(chrome.downloads), downloadId);
    }
}
