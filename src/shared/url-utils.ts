export interface SafeUrlDetails {
  readonly sanitizedUrl: string;
  readonly hostname?: string;
}

export function getSafeUrlDetails(value: string | undefined): SafeUrlDetails | undefined {
  if (value === undefined || value.length === 0) {
    return undefined;
  }

  try {
    const parsed = new URL(value);
    parsed.username = "";
    parsed.password = "";
    parsed.search = "";
    parsed.hash = "";
    return {
      sanitizedUrl: parsed.toString(),
      ...(parsed.hostname.length === 0 ? {} : { hostname: parsed.hostname })
    };
  } catch {
    return undefined;
  }
}
