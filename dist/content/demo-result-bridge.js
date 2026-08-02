const EVENTS_STORAGE_KEY = "downloadSecurityEvents";
const PAGE_REQUEST_TYPE = "AI_GUARD_DEMO_DOWNLOAD_REQUEST";
const PAGE_RESPONSE_TYPE = "AI_GUARD_DEMO_DOWNLOAD_RESPONSE";
function isAllowedDemoPage() {
    return window.location.protocol === "http:" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") &&
        window.location.port === "8080";
}
function setText(id, value) {
    const element = document.getElementById(id);
    if (element !== null) {
        element.textContent = value;
    }
}
function basename(value) {
    if (value === undefined || value.length === 0)
        return "Unknown filename";
    return value.replaceAll("\\", "/").split("/").at(-1) ?? value;
}
function formatBytes(value) {
    if (value === undefined || value < 0)
        return "Unknown";
    if (value < 1024)
        return `${value} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let amount = value / 1024;
    let unitIndex = 0;
    while (amount >= 1024 && unitIndex < units.length - 1) {
        amount /= 1024;
        unitIndex += 1;
    }
    return `${amount.toFixed(amount >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}
function formatDate(value) {
    if (value === undefined)
        return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("zh-TW");
}
function sanitizeDisplayUrl(value) {
    if (value === undefined || value.length === 0)
        return "—";
    try {
        const parsed = new URL(value);
        parsed.username = "";
        parsed.password = "";
        parsed.search = "";
        parsed.hash = "";
        return parsed.toString();
    }
    catch {
        return "Invalid URL";
    }
}
function isValidPageRequest(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const record = value;
    if (record["type"] !== PAGE_REQUEST_TYPE || typeof record["launcherUrl"] !== "string")
        return false;
    try {
        const launcher = new URL(record["launcherUrl"]);
        if (launcher.origin !== window.location.origin || launcher.pathname !== "/redirect")
            return false;
        const network = launcher.searchParams.get("demoNetwork");
        if (network !== "internal" && network !== "external" && network !== "unknown")
            return false;
        const targetValue = launcher.searchParams.get("target");
        if (targetValue === null)
            return false;
        const target = new URL(targetValue);
        return target.protocol === "http:" || target.protocol === "https:";
    }
    catch {
        return false;
    }
}
function renderEvent(event) {
    const status = document.getElementById("result-status");
    if (status !== null) {
        status.className = `result-status ${event.action}`;
        status.textContent = event.action;
    }
    const empty = document.getElementById("result-empty");
    if (empty !== null)
        empty.hidden = true;
    const details = document.getElementById("result-details");
    if (details !== null)
        details.hidden = false;
    setText("result-filename", `${basename(event.filename)}${event.extension === undefined ? "" : ` (${event.extension})`}`);
    setText("result-size", formatBytes(event.totalBytes));
    setText("result-mime", event.mime ?? "Unknown");
    setText("result-source", `${event.sourceHostname ?? "Unknown"} · ${sanitizeDisplayUrl(event.sourceUrl)}`);
    setText("result-final-url", sanitizeDisplayUrl(event.finalUrl));
    setText("result-network", `${event.networkType} · ${event.networkReasonCode}`);
    setText("result-strategy", event.networkStrategy);
    setText("result-risk", event.riskType);
    setText("result-reason", event.reasonCode);
    setText("result-started", formatDate(event.startedAt));
    setText("result-timestamp", formatDate(event.timestamp));
    setText("result-duration", `${event.decisionDurationMs ?? 0} ms`);
    setText("result-error", event.errorMessage ?? "—");
}
async function renderLatest() {
    if (!isAllowedDemoPage())
        return;
    const values = await chrome.storage.local.get(["demoMode", EVENTS_STORAGE_KEY]);
    if (values["demoMode"] !== true)
        return;
    const stored = values[EVENTS_STORAGE_KEY];
    if (!Array.isArray(stored) || stored.length === 0)
        return;
    const latest = stored.at(-1);
    if (latest !== undefined)
        renderEvent(latest);
}
if (isAllowedDemoPage()) {
    void renderLatest();
    window.addEventListener("message", (event) => {
        if (event.source !== window || event.origin !== window.location.origin || !isValidPageRequest(event.data)) {
            return;
        }
        void chrome.runtime.sendMessage({
            type: "START_DEMO_DOWNLOAD",
            launcherUrl: event.data.launcherUrl
        }).then((response) => {
            const ok = typeof response === "object" && response !== null &&
                response["ok"] === true;
            window.postMessage({ type: PAGE_RESPONSE_TYPE, ok }, window.location.origin);
        }).catch(() => {
            window.postMessage({ type: PAGE_RESPONSE_TYPE, ok: false }, window.location.origin);
        });
    });
    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === "local" && changes[EVENTS_STORAGE_KEY] !== undefined) {
            void renderLatest();
        }
    });
}
