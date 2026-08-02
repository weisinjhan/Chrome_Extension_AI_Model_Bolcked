export interface DownloadController {
  pause(downloadId: number): Promise<void>;
  resume(downloadId: number): Promise<void>;
  cancel(downloadId: number): Promise<void>;
}

type DownloadOperation = (downloadId: number, callback: () => void) => void;

function invoke(operation: DownloadOperation, downloadId: number): Promise<void> {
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

export class ChromeDownloadAdapter implements DownloadController {
  pause(downloadId: number): Promise<void> {
    return invoke(chrome.downloads.pause.bind(chrome.downloads), downloadId);
  }

  resume(downloadId: number): Promise<void> {
    return invoke(chrome.downloads.resume.bind(chrome.downloads), downloadId);
  }

  cancel(downloadId: number): Promise<void> {
    return invoke(chrome.downloads.cancel.bind(chrome.downloads), downloadId);
  }
}
