import type { DownloadContext } from "../domain/download/download-context.js";

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function filenameFromUrl(value: string | undefined): string | undefined {
  if (value === undefined || value.length === 0) {
    return undefined;
  }

  try {
    const pathname = new URL(value).pathname;
    const finalSegment = pathname.split("/").filter(Boolean).at(-1);
    return finalSegment === undefined ? undefined : decodePathSegment(finalSegment);
  } catch {
    return undefined;
  }
}

export function resolveFilename(context: DownloadContext): string | undefined {
  if (context.filename !== undefined && context.filename.trim().length > 0) {
    const normalized = context.filename.replaceAll("\\", "/");
    return decodePathSegment(normalized.split("/").at(-1) ?? normalized);
  }

  return filenameFromUrl(context.finalUrl) ?? filenameFromUrl(context.url);
}

export function findMatchedExtension(
  filename: string | undefined,
  blockedExtensions: readonly string[]
): string | undefined {
  if (filename === undefined) {
    return undefined;
  }

  const lowerFilename = filename.toLocaleLowerCase("en-US");
  return [...blockedExtensions]
    .map((extension) => extension.toLocaleLowerCase("en-US"))
    .sort((left, right) => right.length - left.length)
    .find((extension) => lowerFilename.endsWith(extension));
}
