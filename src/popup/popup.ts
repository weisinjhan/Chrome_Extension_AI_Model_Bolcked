import type { DownloadSecurityEvent } from "../domain/download/download-event.js";
import { STORAGE_KEYS } from "../shared/constants.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`Missing popup element: ${id}`);
  }
  return element as T;
}

function basename(value: string | undefined): string {
  if (value === undefined || value.length === 0) {
    return "Unknown filename";
  }
  return value.replaceAll("\\", "/").split("/").at(-1) ?? value;
}

function formatDate(value: string | undefined): string {
  if (value === undefined) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("zh-TW");
}

function formatBytes(value: number | undefined): string {
  if (value === undefined || value < 0) return "Unknown";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let amount = value / 1024;
  let unitIndex = 0;
  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }
  return `${amount.toFixed(amount >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

function sanitizeDisplayUrl(value: string | undefined): string {
  if (value === undefined || value.length === 0) return "—";
  try {
    const parsed = new URL(value);
    parsed.username = "";
    parsed.password = "";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "Invalid URL";
  }
}

function addMetadata(container: HTMLElement, rows: readonly (readonly [string, string])[]): void {
  const list = document.createElement("dl");
  list.className = "metadata";
  for (const [label, value] of rows) {
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = value;
    list.append(term, detail);
  }
  container.append(list);
}

function eventRows(event: DownloadSecurityEvent): readonly (readonly [string, string])[] {
  return [
    ["Download ID", String(event.downloadId)],
    ["Extension", event.extension ?? "—"],
    ["Size", formatBytes(event.totalBytes)],
    ["MIME", event.mime ?? "Unknown"],
    ["Source host", event.sourceHostname ?? "Unknown"],
    ["Final host", event.finalHostname ?? "—"],
    ["Referrer host", event.referrerHostname ?? "—"],
    ["Source URL", sanitizeDisplayUrl(event.sourceUrl)],
    ["Final URL", sanitizeDisplayUrl(event.finalUrl)],
    ["Network", event.networkType],
    ["Strategy", event.networkStrategy],
    ["Network reason", event.networkReasonCode],
    ["Risk", event.riskType],
    ["Reason", event.reasonCode],
    ["Started", formatDate(event.startedAt)],
    ["Logged", formatDate(event.timestamp)],
    ["Decision time", `${event.decisionDurationMs ?? 0} ms`],
    ["Operation error", event.errorMessage ?? "—"]
  ];
}

function statusElement(action: DownloadSecurityEvent["action"]): HTMLSpanElement {
  const status = document.createElement("span");
  status.className = `status ${action}`;
  status.textContent = action;
  return status;
}

function renderLatestBlocked(event: DownloadSecurityEvent | undefined): void {
  const container = requireElement<HTMLDivElement>("latest-blocked");
  container.replaceChildren();
  if (event === undefined) {
    container.className = "featured empty";
    container.textContent = "尚無阻擋紀錄";
    return;
  }
  container.className = "featured blocked";
  const title = document.createElement("div");
  title.className = "title-row";
  const filename = document.createElement("span");
  filename.className = "filename";
  filename.textContent = basename(event.filename);
  title.append(filename, statusElement(event.action));
  container.append(title);
  addMetadata(container, eventRows(event));
}

function renderRecent(events: readonly DownloadSecurityEvent[]): void {
  const container = requireElement<HTMLDivElement>("recent-events");
  container.replaceChildren();
  if (events.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = "尚無下載判斷紀錄";
    container.append(empty);
    return;
  }

  for (const event of events.slice(-10).reverse()) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const row = document.createElement("div");
    row.className = "title-row";
    const filename = document.createElement("span");
    filename.className = "filename";
    filename.textContent = basename(event.filename);
    row.append(filename, statusElement(event.action));
    const time = document.createElement("div");
    time.className = "event-time";
    time.textContent = `${formatDate(event.timestamp)} · ${event.sourceHostname ?? "Unknown host"} · ${formatBytes(event.totalBytes)}`;
    summary.append(row, time);
    const body = document.createElement("div");
    body.className = "details-body";
    addMetadata(body, eventRows(event));
    details.append(summary, body);
    container.append(details);
  }
}

async function render(): Promise<void> {
  const values = await chrome.storage.local.get([STORAGE_KEYS.events, "demoMode"]);
  const stored = values[STORAGE_KEYS.events];
  const events = Array.isArray(stored) ? stored as DownloadSecurityEvent[] : [];
  requireElement("blocked-count").textContent = String(events.filter((event) => event.action === "blocked").length);
  requireElement("allowed-count").textContent = String(events.filter((event) => event.action === "allowed").length);
  requireElement("error-count").textContent = String(events.filter((event) => event.action === "error").length);
  requireElement("last-updated").textContent = events.length === 0
    ? "尚無判斷紀錄"
    : `最近更新：${formatDate(events.at(-1)?.timestamp)}`;
  requireElement("demo-badge").hidden = values["demoMode"] !== true;
  renderLatestBlocked([...events].reverse().find((event) => event.action === "blocked"));
  renderRecent(events);
}

void render().catch(() => {
  requireElement("recent-events").textContent = "讀取下載紀錄失敗";
});
