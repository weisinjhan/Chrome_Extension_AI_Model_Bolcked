export interface KeyValueStorage {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
}

export class ChromeStorageAdapter implements KeyValueStorage {
  async get<T>(key: string): Promise<T | undefined> {
    const values: Record<string, unknown> = await chrome.storage.local.get(key);
    return values[key] as T | undefined;
  }

  async set<T>(key: string, value: T): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  }
}
