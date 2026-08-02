import { STORAGE_KEYS } from "../../shared/constants.js";
export class StorageEventRepository {
    storage;
    maxRecords;
    constructor(storage, maxRecords) {
        this.storage = storage;
        this.maxRecords = maxRecords;
    }
    async claim(downloadId) {
        const records = (await this.storage.get(STORAGE_KEYS.processing)) ?? {};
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
    async complete(downloadId, decisionAction) {
        const records = (await this.storage.get(STORAGE_KEYS.processing)) ?? {};
        records[String(downloadId)] = {
            state: "completed",
            updatedAt: new Date().toISOString(),
            decisionAction
        };
        await this.storage.set(STORAGE_KEYS.processing, records);
    }
    async append(event) {
        const events = (await this.storage.get(STORAGE_KEYS.events)) ?? [];
        await this.storage.set(STORAGE_KEYS.events, [...events, event].slice(-this.maxRecords));
    }
}
