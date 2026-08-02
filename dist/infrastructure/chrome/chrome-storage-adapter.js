export class ChromeStorageAdapter {
    async get(key) {
        const values = await chrome.storage.local.get(key);
        return values[key];
    }
    async set(key, value) {
        await chrome.storage.local.set({ [key]: value });
    }
}
