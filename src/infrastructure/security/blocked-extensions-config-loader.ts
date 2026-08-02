export interface BlockedExtensionsProvider {
  getBlockedExtensions(): Promise<readonly string[]>;
}

interface BlockedExtensionsConfig {
  readonly version: 1;
  readonly description: string;
  readonly blockedExtensions: readonly string[];
}

const CONFIG_PATH = "config/blocked-extensions.json";
const EXTENSION_PATTERN = /^\.[a-z0-9]+(?:\.[a-z0-9]+)*$/;
const MAX_EXTENSIONS = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseConfig(value: unknown): BlockedExtensionsConfig {
  if (!isRecord(value) ||
      value["version"] !== 1 ||
      typeof value["description"] !== "string" ||
      !Array.isArray(value["blockedExtensions"])) {
    throw new Error("BLOCKED_EXTENSIONS_CONFIG_INVALID_SCHEMA");
  }

  const entries = value["blockedExtensions"];
  if (entries.length === 0 || entries.length > MAX_EXTENSIONS) {
    throw new Error("BLOCKED_EXTENSIONS_CONFIG_INVALID_COUNT");
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== "string") {
      throw new Error("BLOCKED_EXTENSIONS_CONFIG_NON_STRING_ENTRY");
    }
    const extension = entry.toLocaleLowerCase("en-US");
    if (entry !== extension || !EXTENSION_PATTERN.test(extension)) {
      throw new Error("BLOCKED_EXTENSIONS_CONFIG_INVALID_EXTENSION");
    }
    if (seen.has(extension)) {
      throw new Error("BLOCKED_EXTENSIONS_CONFIG_DUPLICATE_EXTENSION");
    }
    seen.add(extension);
    normalized.push(extension);
  }

  return {
    version: 1,
    description: value["description"],
    blockedExtensions: Object.freeze(normalized)
  };
}

export class PackagedBlockedExtensionsConfigLoader implements BlockedExtensionsProvider {
  private loading?: Promise<readonly string[]>;

  getBlockedExtensions(): Promise<readonly string[]> {
    this.loading ??= this.load();
    return this.loading;
  }

  private async load(): Promise<readonly string[]> {
    const response = await fetch(chrome.runtime.getURL(CONFIG_PATH), {
      cache: "no-store",
      credentials: "omit"
    });
    if (!response.ok) {
      throw new Error("BLOCKED_EXTENSIONS_CONFIG_LOAD_FAILED");
    }
    const value: unknown = await response.json();
    return parseConfig(value).blockedExtensions;
  }
}
