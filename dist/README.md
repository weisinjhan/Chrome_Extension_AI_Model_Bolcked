# AI Model Download Guard POC — 測試操作 SOP

此 `dist` 資料夾是可直接交付給 POC 測試人員的完整套件。

最短操作流程：

```text
取得並解壓完整 dist
→ 雙擊 dist\start-local-resolver-api.cmd
→ Chrome Load unpacked 選擇 dist
→ 使用 Chrome 觸發測試下載
```

測試人員不需要安裝 Node.js、npm、TypeScript、Visual Studio Code，亦不需要安裝
VS Code 的 PowerShell Extension。請保留整個 `dist` 目錄結構，不要只複製
`manifest.json`。

> 重要：Chrome Extension 無法自行啟動本機程式。測試前仍須先執行本資料夾內的
> `start-local-resolver-api.cmd`，再將同一個 `dist` 資料夾載入 Chrome。

## 1. POC 電腦需求

### 支援基線

- Windows 10 或 Windows 11。
- Windows PowerShell 5.1（Windows 10/11 通常內建）。
- 最新版 Google Chrome Stable，並允許使用「載入未封裝項目」。
- 可使用目前電腦的 DNS 解析下載網址 hostname。
- 本機 TCP port `127.0.0.1:17831` 未被其他程式占用。
- 公司 GPO、AppLocker、WDAC、防毒或 EDR 允許已核准的 `.cmd` / `.ps1` POC。

### 已實際驗證的環境

```text
OS: Windows 11
Windows PowerShell: 5.1.26100.8972 Desktop Edition
Chrome: 150.0.7871.187
```

此版本組合是實測環境，不代表 Chrome 150 是唯一可用版本。專案尚未為所有舊版
Windows、Chrome 或 PowerShell 建立相容性矩陣，因此不承諾未測版本。

### 不需要安裝

- PowerShell 7 (`pwsh`)：不需要；SOP 使用 Windows 內建 `powershell.exe`。
- VS Code PowerShell Extension：不需要；它只提供編輯器功能，不是 Script runtime。
- Node.js / npm / TypeScript：執行已建置的 `dist` 不需要。
- .NET SDK：不需要。
- Chrome `dns` permission：不需要。
- EXE、Windows Service、Native Host 或 Registry 設定：不需要。

## 2. 取得並解壓縮套件

請取得此 branch 的完整 `dist` 資料夾。若從 GitHub 使用 **Download ZIP**，GitHub
會下載整個 repository；解壓後只需保留並使用：

```text
dist\
```

請確認至少存在：

```text
dist\manifest.json
dist\start-local-resolver-api.cmd
dist\local-resolver-api\local-resolver-api.ps1
dist\background\service-worker.js
dist\popup\popup.html
dist\config\blocked-extensions.json
```

不要直接在 ZIP 壓縮檔內執行，也不要移動 `dist` 內單一檔案後再執行。

## 3. 啟動 Local Resolver REST API

在 `dist` 中雙擊：

```text
start-local-resolver-api.cmd
```

也可以在 `dist` 目錄的 PowerShell 執行：

```powershell
.\start-local-resolver-api.cmd
```

看到以下訊息代表 API 已監聽 loopback：

```text
Local Resolver API listening on http://127.0.0.1:17831
Press Ctrl+C to stop.
```

請保持此視窗開啟。每次 Extension 呼叫時會看到：

```text
OPTIONS /api/v1/network/classify
  -> preflight allowed
POST /api/v1/network/classify
  -> hostname=... classification=... addresses=... reason=...
```

Log 不會列出完整下載 URL、query token、Cookie 或 Authorization header。

若要在不啟動 Chrome 的情況下，先使用 `curl.exe` 驗證 API payload、HTTP status、
JSON response、Internal / External / Unknown 與錯誤處理，請閱讀：

```text
local-resolver-api\README.md
```

該文件包含可直接複製的 health、10.*、11.*、8.8.8.8、實際 DNS、invalid JSON、
invalid hostname、錯誤 route 與 Chrome preflight 測試。

Launcher 使用：

```text
powershell.exe -NoProfile -ExecutionPolicy Bypass
```

`Bypass` 只作用於此次新程序，不會永久修改 CurrentUser 或 LocalMachine policy。
只能在有權管理且已核准的 POC 電腦使用。如果公司政策禁止 Script，請交由管理員
核准或簽署，不要自行繞過 GPO、AppLocker 或 WDAC。

## 4. 載入 Extension

1. 開啟 Chrome。
2. 前往 `chrome://extensions`。
3. 開啟右上角「開發人員模式」。
4. 點「載入未封裝項目」。
5. 選擇本 SOP 所在的完整 `dist` 資料夾。
6. 確認出現 `AI Model Download Guard POC` 且沒有 Errors。
7. 建議將 Extension 釘選到工具列。

若曾載入舊版，請在 `chrome://extensions` 點「重新載入」。Manifest 權限變更後，
Chrome 可能要求重新確認權限。

## 5. 測試外部黑名單 URL

以下是 ONNX 官方 GitHub repository 的極小測試檔（約 97–254 bytes），避免阻擋
失效時誤下載大型模型：

```text
https://raw.githubusercontent.com/onnx/onnx/main/onnx/backend/test/data/node/test_abs/model.onnx
https://raw.githubusercontent.com/onnx/onnx/main/onnx/backend/test/data/node/test_add/model.onnx
https://raw.githubusercontent.com/onnx/onnx/main/onnx/backend/test/data/node/test_relu/model.onnx
https://raw.githubusercontent.com/onnx/onnx/main/onnx/backend/test/data/node/test_abs/test_data_set_0/input_0.pb
https://raw.githubusercontent.com/onnx/onnx/main/onnx/backend/test/data/node/test_add/test_data_set_0/input_0.pb
```

若 Chrome 直接在分頁顯示 raw 內容而未建立下載，請對連結使用「連結另存新檔」，
或開啟 URL 後按 `Ctrl+S`。Extension 只能處理 Chrome Downloads API 可觀察的下載。

外部 DNS 的預期結果：

```text
Network: external
Strategy: local-resolver-api
Resolved IPs: 一個或多個實際 IPv4
Network reason: NON_COMPANY_IP_FOUND
Risk: blocked
Reason: EXTERNAL_MODEL_EXTENSION_BLOCKED
Action: blocked
```

公司規則是：所有 IPv4 第一段都是 10 或 11 才是 Internal；只要有其他 IPv4 就是
External；沒有 IPv4 則為 Unknown。若公司 DNS 將外部 hostname 導向 `10.*` / `11.*`
Proxy，依本 POC 規則可能被視為 Internal，請以 Popup 的 `Resolved IPs` 為準。

## 6. 測試非黑名單檔案

使用 Chrome 下載一般 `.pdf` 或 `.txt`。外部來源預期：

```text
Network: external
Risk: safe
Reason: EXTERNAL_NON_MODEL_ALLOWED
Action: allowed
```

## 7. 確認 Extension 是否真的呼叫 API

下載時查看 API 視窗：

- 有 `OPTIONS` / `POST`：Chrome 已呼叫 API。
- 有 `hostname=... classification=...`：API 已完成 DNS 與分類。
- 完全沒有新 log：Extension 沒有連到該 API process，請確認 Reload 與載入路徑。

Popup 若顯示：

```text
LOCAL_RESOLVER_UNAVAILABLE
```

請依序檢查：

1. API 視窗是否仍開啟。
2. `Invoke-RestMethod http://127.0.0.1:17831/health` 是否回傳 `status = ok`。
3. Chrome 載入的是否為目前這個 `dist`。
4. `dist\manifest.json` 是否包含 `http://127.0.0.1:17831/*`。
5. `chrome://extensions` 的 Service Worker 是否有 Network 或 Console error。

## 8. 停止與移除

- 在 API 視窗按 `Ctrl+C` 停止服務。
- 在 `chrome://extensions` 停用或移除 Extension。
- API 只綁定 `127.0.0.1`，不接受其他電腦由 LAN 連入。

## 9. POC 限制

- 只監控安裝 Extension 的該 Chrome Profile 與 Downloads API 可觀察的下載。
- 不監控其他瀏覽器、curl、PowerShell 或整台電腦的檔案傳輸。
- 下載事件前可能已有少量資料傳輸，不保證零位元落地。
- 只依副檔名判斷受管制檔案類型，不掃描內容，也不代表檔案具有惡意。
- Resolver API 只使用 IPv4；IPv6-only hostname 會是 Unknown。
- DNS 查詢結果不保證等於 Chrome 最終實際連線 IP。
- PowerShell API 是單機、單程序 POC，不是正式企業後端。

各資料夾與檔案的詳細用途請閱讀：

```text
DIST-CONTENTS.md
```