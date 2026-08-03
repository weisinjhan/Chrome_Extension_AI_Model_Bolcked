# AI Model Download Guard — Chrome Extension POC

這是一個 Chrome Manifest V3 的瀏覽器層下載防護 POC。

當安裝此 Extension 的 Chrome Profile 發生下載時，Extension 會：

1. 監聽 Chrome Downloads API 的下載事件。
2. 儘早暫停下載。
3. 執行目前設定的 Network Classifier。
4. 依 `config/blocked-extensions.json` 判斷是否命中受管制模型檔案類型。
5. 允許並恢復下載，或取消下載。
6. 將結果保存於 `chrome.storage.local`。
7. 在 Extension Popup 顯示最近紀錄。

本 POC **不掃描檔案內容**。副檔名命中只表示「受管制或疑似模型檔案類型」，
不表示檔案含有惡意模型。

## 重要適用範圍

Extension 只能監控：

- 安裝此 Extension 的 Chrome Profile。
- 可被 Chrome Downloads API 觀察的下載。

Extension 不能監控：

- 整台電腦的所有下載。
- 其他 Chrome Profile。
- 其他瀏覽器。
- curl、PowerShell 或其他程式的下載。
- 作業系統層檔案傳輸。

## 給非開發人員：安裝方式

Repository 已包含建置完成的 `dist/`。一般測試人員不需要安裝 TypeScript，也
不需要先執行 build。

此 PowerShell Local REST API branch 的 `dist/` 亦包含 API Script、雙擊啟動器、
完整操作 SOP 與所有 `dist` 資料夾/檔案用途說明。測試人員只需取得完整 `dist`，
不需要 Node.js、npm、VS Code、VS Code PowerShell Extension 或 PowerShell 7；但因
Chrome Extension 不能自行啟動本機程式，仍須先執行
`dist\start-local-resolver-api.cmd`，再於 Chrome 載入同一個 `dist`。

交付版操作文件：

```text
dist\README.md
dist\DIST-CONTENTS.md
```

### 1. 取得專案

#### 方法 A：GitHub Download ZIP

1. 前往：

   ```text
   https://github.com/weisinjhan/Chrome_Extension_AI_Model_Bolcked
   ```

2. 點 **Code**。
3. 點 **Download ZIP**。
4. 將 ZIP 完整解壓縮，例如：

   ```text
   C:\AI-Model-Download-Guard
   ```

5. 確認解壓後存在：

   ```text
   dist\manifest.json
   dist\background\service-worker.js
   dist\popup\popup.html
   dist\config\blocked-extensions.json
   ```

請勿直接從 ZIP 壓縮檔內載入，也不要只複製單一 `manifest.json`。

#### 方法 B：Git clone

若電腦已有 Git：

```powershell
git clone https://github.com/weisinjhan/Chrome_Extension_AI_Model_Bolcked.git
cd Chrome_Extension_AI_Model_Bolcked
```

### 2. 使用「載入未封裝項目」

1. 開啟 Google Chrome。
2. 在網址列輸入：

   ```text
   chrome://extensions
   ```

3. 開啟右上角 **開發人員模式**。
4. 點左上角 **載入未封裝項目**（Load unpacked）。
5. 選擇專案內的：

   ```text
   dist
   ```

6. 確認頁面出現：

   ```text
   AI Model Download Guard POC
   ```

7. 建議點 Chrome 工具列右側拼圖圖示，將 Extension 釘選。

若 Chrome 顯示 Manifest 錯誤，最常見原因是選錯資料夾。選取的資料夾內必須
直接存在 `manifest.json`，所以應選 `dist/`，不是專案根目錄。

## 啟動本機 DNS Resolver API

本 POC 使用純文字 PowerShell Script，解析「下載網址的 hostname」，再依公司規則
判斷內外網。不需要安裝 EXE、Native Host、.NET SDK、Node.js 或修改 Registry。

在專案根目錄開啟 PowerShell：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\local-resolver-api\local-resolver-api.ps1
```

看到以下訊息代表啟動成功：

```text
Local Resolver API listening on http://127.0.0.1:17831
```

每次 Extension 呼叫時，API 視窗會顯示 method/path，以及下載 hostname、分類、解析 IP
與 reason code；不會顯示完整下載 URL、query token 或 Cookie。若下載時完全沒有新增
request log，表示 Chrome 尚未連到 API。

保持視窗開啟，測試結束後按 `Ctrl+C` 停止。可使用另一個 PowerShell 視窗檢查：

```powershell
Invoke-RestMethod http://127.0.0.1:17831/health
```

`-ExecutionPolicy Bypass` 只套用到這一次新啟動的 PowerShell 程序，不會修改
`CurrentUser` 或 `LocalMachine` 的永久設定。只能在你有權管理且已核准的測試電腦使用；
若公司 GPO、AppLocker 或 WDAC 禁止 Script，請交由管理員核准或簽署，不要自行繞過
公司政策。詳細 API 測試方式見 `local-resolver-api/README.md`。

## 手動驗證流程

### 測試前確認

1. 確認 Local Resolver API 正在執行。
2. 在 `chrome://extensions` 確認 Extension 已啟用且沒有 Errors。
3. 確認工具列可看到 Extension 圖示。
4. 確認受管制副檔名清單包含欲測試的副檔名：

   ```text
   dist\config\blocked-extensions.json
   ```

### 測試受管制模型副檔名

1. 使用 Chrome 開啟一個可信且可直接下載的 HTTP/HTTPS 檔案 URL。
2. 檔名需命中黑名單，例如 `.onnx`、`.gguf` 或 `.safetensors`。
3. 啟動下載。
4. 預期下載被取消或顯示失敗。
5. 點 Extension 圖示查看最新事件。

若下載 hostname 解析到公司內部 IP，模型副檔名也會允許；若解析到外部 IP，預期事件包含：

```text
Network: external
Strategy: local-resolver-api
Resolved IPs: 實際解析的 IPv4
Network reason: NON_COMPANY_IP_FOUND
Risk: blocked
Reason: EXTERNAL_MODEL_EXTENSION_BLOCKED
Action: blocked
```

### 測試非黑名單副檔名

1. 使用 Chrome 下載一般檔案，例如 `.pdf` 或 `.txt`。
2. 預期下載正常完成。
3. 點 Extension 圖示查看最新事件。

預期事件包含：

```text
Network: external
Strategy: local-resolver-api
Risk: safe
Reason: EXTERNAL_NON_MODEL_ALLOWED
Action: allowed
```

### 大小寫測試

黑名單比對不分大小寫。例如設定包含 `.onnx` 時，以下檔名都應命中：

```text
model.onnx
MODEL.ONNX
Model.OnNx
```

### Chrome 限制

Downloads API 事件發生前可能已有少量資料開始傳輸。此 POC 不是作業系統核心層或
企業 Proxy，因此不保證零位元落地。

## 查看 Extension Popup

點工具列上的 Extension 圖示，可查看：

- Blocked / Allowed / Error 累計數量。
- 最近一次阻擋。
- 最近 10 筆事件。
- 檔名與命中副檔名。
- 預估總大小與 MIME type。
- 安全化後的來源與最終 URL。
- Source / Final / Referrer hostname。
- Network classification、strategy 與 reason code。
- 本機 API 實際解析的 IPv4 addresses。
- Risk classification 與最終 reason code。
- 開始時間、記錄時間與判斷耗時。
- Chrome API pause、resume 或 cancel 的操作錯誤。

Popup 不顯示已下載位元組、paused 或 exists。URL 顯示會移除 username、password、
query string 與 fragment，避免顯示可能的 token。

## 修改受管制副檔名清單

來源設定檔：

```text
config\blocked-extensions.json
```

詳細規則請參考：

```text
config\README.md
```

修改後必須由開發或維護人員執行：

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run build
```

Build 會更新：

```text
dist\config\blocked-extensions.json
```

接著開啟 `chrome://extensions`，找到 Extension 並點 **重新載入**。

不要只修改 `dist` 後再執行 build，因為 build 會以 `config/` 的來源設定覆蓋它。

## Extension 更新方式

取得新版檔案後：

1. 以新版內容完整取代舊專案資料夾，或執行 `git pull`。
2. 確認 `dist/manifest.json` 存在。
3. 開啟 `chrome://extensions`。
4. 找到 Extension，點 **重新載入**。

通常不必先移除 Extension。直接 Reload 可保留 `chrome.storage.local` 中既有的下載
事件紀錄。

## 常見問題

### Popup 沒有更新

1. 確認下載出現在 `chrome://downloads`。
2. 等待一至數秒後重新開啟 Popup。
3. 到 `chrome://extensions` 檢查 Extension 是否有 Errors。
4. 點 **重新載入** 後再測一次。

### 黑名單檔案沒有被阻擋

1. 確認 Chrome 真正取得的檔名副檔名有命中清單。
2. 確認載入的是最新 `dist/`。
3. 確認修改 JSON 後已重新 build 並 Reload Extension。
4. 某些 URL 會 redirect 或由 Content-Disposition 改變檔名，請在 Popup 查看實際檔名。

### Chrome 顯示下載失敗或已取消

若 Popup 顯示 `Action: blocked`，這是受管制副檔名測試的預期結果。

### Network 顯示 Unknown

先查看 Popup 的 Network reason：

- `LOCAL_RESOLVER_UNAVAILABLE`：PowerShell API 未啟動或無法連線。
- `LOCAL_RESOLVER_TIMEOUT`：API 在 2 秒內沒有回應。
- `LOCAL_RESOLVER_INVALID_RESPONSE`：回應 JSON 不符合固定 schema。
- `DNS_RESOLUTION_FAILED`：該下載 hostname 無法由測試電腦目前 DNS 解析。
- `DNS_NO_IPV4_ADDRESSES`：沒有可用的 IPv4 address。

目前規則為 Unknown + 黑名單副檔名阻擋，Unknown + 非黑名單副檔名允許。

## 開發與維護指令

前置條件：Node.js LTS 與 npm。

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run build
```

- `npm.cmd run typecheck`：執行 TypeScript strict 檢查。
- `npm.cmd run build`：清空並重建 `dist/`。

Repository 刻意版本控制 `dist/`，讓非開發人員可直接使用「載入未封裝項目」。
每次修改 source 或 config 後，提交前必須重新 build 並一併提交 `dist/`。

## 權限與安全邊界

Manifest 權限與精確的本機 API host permission：

```json
"permissions": ["downloads", "storage"],
"host_permissions": ["http://127.0.0.1:17831/*"]
```

- 沒有 `<all_urls>`。
- 只允許固定 `127.0.0.1:17831`，沒有任意網站 host permission。
- 沒有 `content_scripts`。
- 沒有 `dns` 權限。
- 不讀取或執行下載內容。
- 不記錄 Cookie、Authorization header、密碼或完整敏感 token。
- 不動態載入遠端 JavaScript。
- Popup 只讀事件紀錄，不能要求取消任意下載。

## 目前限制與後續方向

- Network Classifier 透過本機 PowerShell API 解析下載 hostname。
- API 直接套用公司自訂的 10/11 第一個 octet 規則並回傳分類。
- API 只保留 IPv4；IPv6-only hostname 會是 Unknown。
- Script 必須在測試期間保持執行，且可能受公司 Script 執行政策限制。
- 正式環境應替換成公司管理的 HTTPS Resolver API 或核准的本機程式。
- 模型風險目前只依副檔名，不掃描模型內容。
- `NetworkClassifier` 與 `ModelRiskChecker` 已透過介面注入，可在後續替換 adapter。
- Extension 只能監控目前 Chrome Profile 可被 Downloads API 觀察的下載。
