# Blocked extension configuration

Edit `blocked-extensions.json` to manage the POC regulated model file types.
This list identifies file types for policy enforcement; it does not determine
that a model is malicious.

Rules:

- Keep `version` equal to `1`.
- `blockedExtensions` must contain 1–200 unique lowercase entries.
- Every entry must begin with `.` and contain only lowercase letters and digits.
- Multi-part extensions such as `.tar.gz` are supported.
- Do not add paths, wildcards, regular expressions, query strings, or MIME types.

After editing, rebuild and reload the unpacked extension:

```powershell
npm.cmd run build
```

Then open `chrome://extensions` and click **Reload**. The build copies the file
to `dist/config/blocked-extensions.json`. If the packaged JSON is missing or
invalid, external/unknown evaluation fails closed through the existing error
decision path rather than silently using an empty blacklist.
