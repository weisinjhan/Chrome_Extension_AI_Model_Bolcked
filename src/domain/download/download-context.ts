export interface DownloadContext {
  readonly downloadId: number;
  readonly url: string;
  readonly finalUrl?: string;
  readonly filename?: string;
  readonly mime?: string;
  readonly referrer?: string;
  readonly totalBytes?: number;
  readonly startedAt: string;
}
