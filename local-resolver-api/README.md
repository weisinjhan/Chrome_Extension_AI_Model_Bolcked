# Local Resolver API（PowerShell POC）

此獨立 POC REST API 解析 Chrome 下載 URL 中的 hostname，並依公司自訂 IPv4 規則
回傳 `internal`、`external` 或 `unknown`。它不會讀取或判斷 Windows 電腦名稱，也不
接收完整下載 URL。

## 1. 啟動 API

若使用交付版 `dist`，在 `dist` 中雙擊：

```text
start-local-resolver-api.cmd
```

或在 `dist` 目錄執行：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\local-resolver-api\local-resolver-api.ps1
```

若使用完整 source repository，則從 repository 根目錄執行相同命令。

啟動成功：

```text
Local Resolver API listening on http://127.0.0.1:17831
Press Ctrl+C to stop.
```

API 只監聽 `http://127.0.0.1:17831`，不接受其他電腦由 LAN 連入。測試完成後在
API 視窗按 `Ctrl+C` 停止。

`-ExecutionPolicy Bypass` 只作用於該次新 PowerShell process，不會永久修改
CurrentUser 或 LocalMachine policy。只可用於已核准的 POC 電腦；若 GPO、
AppLocker 或 WDAC 阻擋 Script，應交由管理員核准或簽署。

## 2. 測試工具注意事項

以下 `curl.exe` 範例應在 **PowerShell 視窗**執行。請明確輸入 `curl.exe`，不要只
輸入 `curl`，因為某些 Windows PowerShell 環境會將 `curl` 解讀為
`Invoke-WebRequest` alias，參數行為與 curl 不同。

Windows 10/11 的近期版本通常內建 `curl.exe`。若測試電腦沒有 curl，不需額外安裝，
可使用本文後面的 `Invoke-RestMethod` 範例。

使用 `-i` 會同時顯示 HTTP response headers 與 JSON body。JSON property 順序可能
不同，不影響 contract。

Windows PowerShell 5.1 將參數交給 native `curl.exe` 時，JSON 內的雙引號必須保留
反斜線，例如：

```text
'{\"downloadHostname\":\"8.8.8.8\"}'
```

請依下列範例原樣複製。這項轉義只適用於本文的 `curl.exe` 命令；JSON request body
實際送到 HTTP server 時仍是標準的 `{"downloadHostname":"8.8.8.8"}`（不包含
反斜線）。

## 3. API Contract

### Health endpoint

```http
GET /health
```

正常 response：

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
```

```json
{
  "status": "ok",
  "service": "local-resolver-api",
  "version": "0.1.0"
}
```

### Classification endpoint

```http
POST /api/v1/network/classify
Content-Type: application/json
```

Request：

```json
{
  "downloadHostname": "example.com"
}
```

成功 response schema：

```json
{
  "downloadHostname": "example.com",
  "classification": "internal | external | unknown",
  "addresses": ["IPv4 address"],
  "reasonCode": "fixed reason code"
}
```

公司 POC Policy：

- 所有解析出的合法 IPv4 第一個 octet 都是 10 或 11：`internal`。
- 只要有任一合法 IPv4 的第一個 octet 不是 10 或 11：`external`。
- DNS 失敗、逾時或沒有 IPv4：`unknown`。

Policy 從已驗證的 `IPAddress` 讀第一個 byte，不使用字串 `StartsWith`。

## 4. `curl.exe` 正常案例

先啟動 API，再開啟**另一個 PowerShell 視窗**執行以下測試。

### Test A：Health check

```powershell
curl.exe -i http://127.0.0.1:17831/health
```

預期：

```text
HTTP/1.1 200 OK
{"status":"ok","service":"local-resolver-api","version":"0.1.0"}
```

API 視窗預期新增：

```text
GET /health
```

### Test B：10.* 應為 Internal

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"10.20.30.40\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 200 OK
{"downloadHostname":"10.20.30.40","classification":"internal","addresses":["10.20.30.40"],"reasonCode":"COMPANY_INTERNAL_IPS_ONLY"}
```

API 視窗：

```text
POST /api/v1/network/classify
  -> hostname=10.20.30.40 classification=internal addresses=10.20.30.40 reason=COMPANY_INTERNAL_IPS_ONLY
```

### Test C：11.* 應為 Internal

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"11.20.30.40\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期 JSON：

```json
{
  "downloadHostname": "11.20.30.40",
  "classification": "internal",
  "addresses": ["11.20.30.40"],
  "reasonCode": "COMPANY_INTERNAL_IPS_ONLY"
}
```

### Test D：其他 IPv4 應為 External

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"8.8.8.8\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 200 OK
{"downloadHostname":"8.8.8.8","classification":"external","addresses":["8.8.8.8"],"reasonCode":"NON_COMPANY_IP_FOUND"}
```

API 視窗：

```text
POST /api/v1/network/classify
  -> hostname=8.8.8.8 classification=external addresses=8.8.8.8 reason=NON_COMPANY_IP_FOUND
```

### Test E：實際 DNS hostname

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"raw.githubusercontent.com\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

一般公網 DNS 預期：

```json
{
  "downloadHostname": "raw.githubusercontent.com",
  "classification": "external",
  "addresses": ["實際 DNS 回傳的一個或多個 IPv4"],
  "reasonCode": "NON_COMPANY_IP_FOUND"
}
```

`addresses` 數量、內容與順序會依 DNS、公司 Proxy、VPN、地區、時間及 cache 而變，
不可寫死。若公司 DNS 將 hostname 導向全部為 `10.*` / `11.*` 的 Proxy，依目前公司
Policy 會得到 `internal`。

### Test F：不存在的 DNS 應為 Unknown

`.invalid` 是保留給無效名稱使用的 top-level domain：

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"does-not-exist.invalid\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期 HTTP status 仍為 `200 OK`，因為 request 格式有效，但分類結果是 Unknown：

```json
{
  "downloadHostname": "does-not-exist.invalid",
  "classification": "unknown",
  "addresses": [],
  "reasonCode": "DNS_RESOLUTION_FAILED"
}
```

極少數環境若 DNS request 直到 2 秒 timeout，reason code 可能是
`DNS_RESOLUTION_TIMEOUT`。

## 5. `curl.exe` 錯誤案例

### Test G：JSON 格式錯誤

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{not-json}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 400 Bad Request
{"reasonCode":"INVALID_JSON"}
```

### Test H：不合法 hostname

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data-raw '{\"downloadHostname\":\"https://example.com/file.onnx?token=secret\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 400 Bad Request
{"reasonCode":"INVALID_DOWNLOAD_HOSTNAME"}
```

API 只接受 hostname，不接受 URL，因此不會把 query token 傳給 DNS resolver。

### Test I：缺少 `Content-Type: application/json`

```powershell
curl.exe -i `
  -X POST `
  --data-raw '{\"downloadHostname\":\"8.8.8.8\"}' `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 415 Unsupported Media Type
{"reasonCode":"CONTENT_TYPE_NOT_SUPPORTED"}
```

### Test J：不存在的 route

```powershell
curl.exe -i http://127.0.0.1:17831/not-found
```

預期：

```text
HTTP/1.1 404 Not Found
{"reasonCode":"ROUTE_NOT_FOUND"}
```

## 6. Chrome Preflight 測試

Chrome 從 Extension 呼叫 loopback API 時可能先送出 CORS / Private Network Access
preflight：

```powershell
curl.exe -i `
  -X OPTIONS `
  -H "Origin: chrome-extension://test-extension-id" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type" `
  -H "Access-Control-Request-Private-Network: true" `
  http://127.0.0.1:17831/api/v1/network/classify
```

預期：

```text
HTTP/1.1 200 OK
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
Access-Control-Allow-Private-Network: true
{"status":"ok"}
```

API 視窗：

```text
OPTIONS /api/v1/network/classify
  -> preflight allowed
```

## 7. 不使用 curl 的 PowerShell 測試

### Health

```powershell
Invoke-RestMethod http://127.0.0.1:17831/health
```

### Classification

```powershell
$body = @{ downloadHostname = "8.8.8.8" } | ConvertTo-Json
Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:17831/api/v1/network/classify `
  -ContentType application/json `
  -Body $body
```

正常結果類似：

```text
downloadHostname classification addresses  reasonCode
---------------- -------------- ---------  ----------
8.8.8.8          external       {8.8.8.8} NON_COMPANY_IP_FOUND
```

若要同時看到非 2xx response 的 status/body，使用前述 `curl.exe -i` 較直觀。

## 8. API 視窗 Log 與資料保護

每個 request 會顯示 method/path。成功分類另顯示 download hostname、classification、
resolved IPv4 addresses 與 reason code。

API 不應顯示或保存：

- 完整下載 URL
- query parameter token
- Cookie
- Authorization header
- 下載檔案內容

錯誤 request 只記錄 method/path，不將未驗證 payload 印到 console。

## 9. Reason Codes

| HTTP | Classification | Reason code | 意義 |
|---|---|---|---|
| 200 | `internal` | `COMPANY_INTERNAL_IPS_ONLY` | 所有 IPv4 均為 10.* 或 11.* |
| 200 | `external` | `NON_COMPANY_IP_FOUND` | 至少一個 IPv4 不屬於 10.* / 11.* |
| 200 | `unknown` | `DNS_RESOLUTION_FAILED` | DNS 查詢失敗 |
| 200 | `unknown` | `DNS_RESOLUTION_TIMEOUT` | DNS 查詢超過 2 秒 |
| 200 | `unknown` | `DNS_NO_IPV4_ADDRESSES` | DNS 沒有可用 IPv4 |
| 400 | — | `INVALID_JSON` | Body 不是有效 JSON |
| 400 | — | `INVALID_DOWNLOAD_HOSTNAME` | 缺少或不接受 hostname |
| 400 | — | `INVALID_HTTP_REQUEST` | HTTP request 無法安全解析 |
| 404 | — | `ROUTE_NOT_FOUND` | Method/path 不存在 |
| 415 | — | `CONTENT_TYPE_NOT_SUPPORTED` | POST 未使用 application/json |

## 10. POC 限制

- 這是單程序、逐一處理 request 的本機 POC，不是正式企業後端。
- 只解析 IPv4；IPv6-only hostname 會是 Unknown。
- DNS 結果不保證等於 Chrome 最終實際連線 IP。
- 沒有 TLS；安全邊界依賴只綁定 `127.0.0.1`。
- 正式環境應使用公司管理的 HTTPS Resolver API 或核准的本機程式。