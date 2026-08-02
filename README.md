# AI Model Download Guard — Chrome Extension POC

這是一個 Chrome Manifest V3 的瀏覽器層下載防護 POC。它只監控安裝此
Extension 的 Chrome Profile，不能監控整台電腦、其他瀏覽器、curl、PowerShell
或其他程式的下載。

本 POC 不掃描檔案內容。外部／未知網路下載若命中受管制模型副檔名清單，
Extension 會嘗試取消下載並保存事件紀錄。副檔名命中只表示「受管制或疑似模型
檔案類型」，不表示檔案含有惡意模型。

## 給測試人員：最快使用方式

測試人員不需要修改程式，也不需要安裝 TypeScript。Repository 已包含建置好的
`dist/`，Chrome 應載入這個資料夾，而不是專案根目錄。

### 1. 取得專案

使用以下任一方法：

#### 方法 A：下載 ZIP（最適合非開發人員）

1. 在 Git 網頁點 **Code**。
2. 點 **Download ZIP**。
3. 將 ZIP 完整解壓縮，例如：

   ```text
   C:\AI-Model-Download-Guard
   ```

4. 確認解壓後可看到：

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
git clone <repository-url>
cd <repository-folder>
```

### 2. 使用 Chrome「載入未封裝項目」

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

   範例：

   ```text
   C:\AI-Model-Download-Guard\dist
   ```

6. 確認頁面出現：

   ```text
   AI Model Download Guard POC
   ```

7. 建議點 Chrome 工具列右側拼圖圖示，將 Extension 釘選。

若顯示 Manifest 錯誤，最常見原因是選錯資料夾。選取的資料夾內必須直接存在
`manifest.json`，所以應選 `dist/`。

## 啟動 POC 測試頁

Demo 網頁需要 localhost HTTP server。它與 Extension 核心程式隔離，
`dist/manifest.json` 不引用 `poc-demo/`。

### 前置條件

電腦需安裝 Node.js。可在 PowerShell 執行：

```powershell
node --version
npm --version
```

若兩者都有版本號即可。若沒有，請由資訊人員安裝 Node.js LTS。

### 啟動步驟

1. 在 Windows 檔案總管開啟專案資料夾。
2. 在資料夾空白處按住 `Shift` 並按滑鼠右鍵，選擇「在終端機中開啟」；或在
   VS Code 開啟此資料夾後選 `Terminal → New Terminal`。
3. 執行：

   ```powershell
   npm.cmd run demo
   ```

4. 看到以下訊息代表成功：

   ```text
   POC Demo: http://localhost:8080
   ```

5. 保持此終端視窗開啟。
6. 在 Chrome 開啟：

   ```text
   http://localhost:8080
   ```

7. 若剛重新載入 Extension，回到 Demo 頁按 `Ctrl+F5`，讓新版 localhost-only
   Demo bridge 注入頁面。

停止 Demo server：回到終端按 `Ctrl+C`。

## 固定測試情境

測試頁有五個按鈕。每次點擊後，請同時檢查：

- 頁面的「當前下載資訊」。
- Chrome 工具列上的 Extension Popup。
- Chrome 下載清單 `chrome://downloads`。

### A. 內網模型檔案

```text
internal-model.gguf
```

預期：

- 下載成功。
- Action：`allowed`。
- Network：`internal`。
- Strategy：`static-demo`。
- Network reason：`DEMO_INTERNAL_NETWORK`。
- Reason：`INTERNAL_NETWORK_ALLOWED`。
- Risk：`not-checked`。

### B. 外網模型檔案

```text
external-model.safetensors
```

預期：

- 下載被取消／阻擋。
- Action：`blocked`。
- Network：`external`。
- Strategy：`static-demo`。
- Network reason：`DEMO_EXTERNAL_NETWORK`。
- Reason：`EXTERNAL_MODEL_EXTENSION_BLOCKED`。

### C. 外網非模型檔案

```text
external-document.pdf
```

預期：

- 下載成功。
- Action：`allowed`。
- Network：`external`。
- Reason：`EXTERNAL_NON_MODEL_ALLOWED`。

### D. 內網非模型檔案

```text
internal-document.txt
```

預期：

- 下載成功。
- Action：`allowed`。
- Network：`internal`。
- Reason：`INTERNAL_NETWORK_ALLOWED`。

### E. 未知來源模型

```text
unknown-model.onnx
```

預期：

- 下載被取消／阻擋。
- Action：`blocked`。
- Network：`unknown`。
- Network reason：`DEMO_UNKNOWN_NETWORK`。
- Reason：`UNKNOWN_NETWORK_MODEL_BLOCKED`。

## 手動網址測試

1. 在 Demo 頁「手動網址測試」輸入完整的 `http://` 或 `https://` 下載 URL。
2. 選擇 POC 模擬網路類型：Internal、External 或 Unknown。
3. 點 **執行下載**。
4. 頁面不應跳轉；Extension 會使用 `chrome.downloads.download()` 啟動下載。
5. 等待「當前下載資訊」更新。

可測試的 ONNX URL：

```text
https://github.com/onnx/models/raw/main/validated/vision/classification/mnist/model/mnist-12.onnx
```

使用同一 URL 時：

- Internal：預期 Allowed。
- External：預期 Blocked。
- Unknown：預期 Blocked。

注意：下拉選單是 Demo 模擬，不是 DNS 解析。若 URL 不是實際下載回應、已失效、
需要登入或被網路政策攔截，Chrome 可能無法取得檔案。

## 查看 Extension Popup

點工具列上的 Extension 圖示，可查看：

- Allowed / Blocked / Error 累計數量。
- 最近一次阻擋。
- 最近 10 筆事件。
- 檔名、副檔名、預估總大小與 MIME。
- 安全化 URL 與 hostname。
- 網路分類、策略與 reason code。
- Risk classification、決策耗時與 Chrome API 操作錯誤。

Popup 不顯示已下載大小、paused 或 exists。URL 顯示會移除帳密、query string 與
fragment，避免顯示可能的 token。

## 修改受管制副檔名清單

來源設定檔：

```text
config\blocked-extensions.json
```

如果只是使用已交付版本，不需修改。需要修改時請參考 `config/README.md`。

修改來源 JSON 後必須由開發／維護人員執行：

```powershell
npm.cmd install
npm.cmd run build
```

再到 `chrome://extensions` 點 Extension 的 **重新載入**。Build 會更新：

```text
dist\config\blocked-extensions.json
```

不要只改 `dist` 後再執行 build，因為 build 會以 `config/` 來源覆蓋它。

## Extension 更新方式

取得新版檔案後：

1. 以新版內容完整取代舊專案資料夾。
2. 確認 `dist/manifest.json` 存在。
3. 開啟 `chrome://extensions`。
4. 找到 Extension，點 **重新載入**。
5. 若 Demo 頁已開啟，按 `Ctrl+F5`。

通常不必先移除 Extension；直接 Reload 可保留 `chrome.storage.local` 事件紀錄。

## 常見問題

### localhost:8080 拒絕連線

原因：Demo server 尚未啟動或終端已關閉。

處理：

```powershell
npm.cmd run demo
```

`start http://localhost:8080` 只會開瀏覽器，不會啟動 server。

### 顯示「Extension 無法啟動下載」

1. 到 `chrome://extensions` 點重新載入。
2. Demo 頁按 `Ctrl+F5`。
3. 確認網址正好是 `http://localhost:8080` 或 `http://127.0.0.1:8080`。
4. 確認 Extension 沒有錯誤訊息。

### Internal 模型被判定成 external

Popup 若顯示：

```text
static-mock-external
MOCK_EXTERNAL_NETWORK
```

代表仍在使用舊頁面／舊 content script，或不是從 localhost:8080 Demo bridge 啟動。
請 Reload Extension，再對頁面按 `Ctrl+F5`。

### Popup 沒有更新

1. 等待一至數秒後重新開啟 Popup。
2. 確認下載確實出現在 `chrome://downloads`。
3. 在 `chrome://extensions` 檢查 Extension 是否有 Errors。

### Chrome 顯示下載失敗或已取消

對 Blocked 情境是預期結果。Chrome Downloads API 的事件觸發前可能已有少量資料
開始傳輸；此 POC 不是作業系統層零位元落地防護。

### Cline 顯示 Shell Integration Unavailable

這是開發工具擷取終端輸出的警告，不影響 Extension 或 Demo server。一般測試人員
不需要使用 Cline。

## 開發／維護人員指令

前置：Node.js LTS 與 npm。

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run build
npm.cmd run demo
```

- `npm.cmd run typecheck`：TypeScript strict 檢查。
- `npm.cmd run build`：重建 `dist/`。
- `npm.cmd run demo`：啟動 localhost:8080 Demo。

本 Repository 刻意版本控制 `dist/`，讓非開發人員可直接使用 Load unpacked。
每次修改 source 或 config 後，提交前必須重新 build 並一併提交 `dist/`。

## 權限與安全邊界

Manifest 權限：

```json
["downloads", "storage"]
```

- 沒有 `<all_urls>`。
- 沒有 `dns` 權限。
- Demo content script 僅匹配 localhost / 127.0.0.1，且程式內再次限制 port 8080。
- 不讀取或執行下載內容。
- 不記錄 Cookie、Authorization header、密碼或完整敏感 token。
- 不動態載入遠端 JavaScript。
- Demo 頁不能指定 download ID，也不能要求取消其他下載。

## 目前限制

- 一般模式目前使用固定 External Mock，不是真實 DNS 判斷。
- Demo 的 Internal / External / Unknown 是測試模擬。
- 真實來源分類需後續實作 Resolver API + `CompanyInternalIpPolicy`。
- 模型風險目前只依副檔名，不掃描模型內容。
- `NetworkClassifier` 與 `ModelRiskChecker` 已抽象，可在後續替換成 API adapter。
- Extension 只能監控目前 Chrome Profile 可被 Downloads API 觀察的下載。
