# Local Resolver API (PowerShell POC)

This isolated POC server resolves the hostname extracted from a Chrome download
URL. It does not inspect the Windows computer name.

## Start

From the repository root:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\local-resolver-api\local-resolver-api.ps1
```

`-ExecutionPolicy Bypass` applies only to this new PowerShell process and does
not persistently modify CurrentUser or LocalMachine policy. Use it only on an
authorized test computer. If company GPO, AppLocker, or WDAC blocks scripts,
ask the administrator to approve/sign the script or use a centrally hosted API.

The server listens only on:

```text
http://127.0.0.1:17831
```

Stop it with `Ctrl+C`.

Each request prints a diagnostic line with method/path and then the download
hostname, classification, resolved IPs, and reason code. It does not print the
full download URL, query token, Cookie, or Authorization header.

## Health check

```powershell
Invoke-RestMethod http://127.0.0.1:17831/health
```

## Classify a download hostname

```powershell
$body = @{ downloadHostname = "example.com" } | ConvertTo-Json
Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:17831/api/v1/network/classify `
  -ContentType application/json `
  -Body $body
```

Company POC policy:

- All resolved IPv4 addresses start with octet 10 or 11: `internal`.
- Any other resolved IPv4 address: `external`.
- No usable IPv4 or DNS failure: `unknown`.

The policy reads the first byte from a validated `IPAddress`; it does not use a
string `StartsWith` check.

This script is for a local POC only. A production deployment should use a
centrally managed HTTPS API or an approved native application.