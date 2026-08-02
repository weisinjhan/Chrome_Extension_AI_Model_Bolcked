import type {
  DownloadProcessingRecord,
  DownloadSecurityEvent
} from "../../domain/download/download-event.js";
import { STORAGE_KEYS } from "../../shared/constants.js";
import type { KeyValueStorage } from "../chrome/chrome-storage-adapter.js";

type ProcessingRecords = Record<string, DownloadProcessingRecord>;

export class StorageEventRepository {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly maxRecords: number
  ) {}

  async claim(downloadId: number): Promise<boolean> {
    const records = (await this.storage.get<ProcessingRecords>(STORAGE_KEYS.processing)) ?? {};
    if (records[String(downloadId)] !== undefined) {
      return false;
    }

    records[String(downloadId)] = {
      state: "processing",
      updatedAt: new Date().toISOString()
    };
    await this.storage.set(STORAGE_KEYS.processing, records);
    return true;
  }

  async complete(
    downloadId: number,
    decisionAction: "allow" | "block" | "error"
  ): Promise<void> {
    const records = (await this.storage.get<ProcessingRecords>(STORAGE_KEYS.processing)) ?? {};
    records[String(downloadId)] = {
      state: "completed",
      updatedAt: new Date().toISOString(),
      decisionAction
    };
    await this.storage.set(STORAGE_KEYS.processing, records);
  }

  async append(event: DownloadSecurityEvent): Promise<void> {
    const events =
      (await this.storage.get<DownloadSecurityEvent[]>(STORAGE_KEYS.events)) ?? [];
    await this.storage.set(STORAGE_KEYS.events, [...events, event].slice(-this.maxRecords));
  }
}
