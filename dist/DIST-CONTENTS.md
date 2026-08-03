# `dist` 資料夾與檔案用途

`dist` 是 Chrome Extension 的建置與 POC 交付產物。Chrome 使用「載入未封裝項目」
時應選擇此資料夾。

## 完整結構

```text
dist/
├── manifest.json
├── README.md
├── DIST-CONTENTS.md
├── start-local-resolver-api.cmd
├── application/
│   ├── download-guard-service.js
│   └── event-log-service.js
├── background/
│   ├── download-listener.js
│   └── service-worker.js
├── config/
│   └── blocked-extensions.json
├── domain/
│   ├── download/
│   │   ├── download-context.js
│   │   ├── download-decision.js
│   │   └── download-event.js
│   ├── network/
│   │   ├── network-classification.js
│   │   └── network-classifier.js
│   └── security/
│       ├── model-risk-checker.js
│       └── model-risk-result.js
├── infrastructure/
│   ├── chrome/
│   │   ├── chrome-download-adapter.js
│   │   └── chrome-storage-adapter.js
│   ├── logging/
│   │   └── storage-event-repository.js
│   ├── network/
│   │   ├── local-resolver-api-classifier.js
│   │   └── mock-network-classifier.js
│   └── security/
│       ├── blocked-extensions-config-loader.js
│       └── extension-blacklist-checker.js
├── local-resolver-api/
│   ├── local-resolver-api.ps1
│   └── README.md
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
└── shared/
    ├── constants.js
    ├── filename-utils.js
    └── url-utils.js
```

## 根目錄檔案

### `manifest.json`

Chrome MV3 入口設定，宣告 Extension 名稱、版本、`downloads` / `storage` 權限、
loopback API host permission、Service Worker 與 Popup 路徑。

### `README.md`

給 POC 測試人員的完整操作 SOP、系統需求、測試 URL、預期結果與疑難排解。

### `DIST-CONTENTS.md`

本文件，說明 `dist` 中每個資料夾與檔案的用途。

### `start-local-resolver-api.cmd`

Windows 測試人員的啟動器。它從目前 `dist` 的相對路徑呼叫內建
`powershell.exe`，不需安裝 VS Code PowerShell Extension 或 PowerShell 7。

## `application/`

應用服務層，協調下載防護使用案例，不直接實作 Chrome API 或 DNS。

- `download-guard-service.js`：依 NetworkClassifier 與 ModelRiskChecker 產生
  allow/block/error 決策。
- `event-log-service.js`：將下載 context、network/risk 結果與 Chrome operation
  錯誤轉成可保存的事件。

## `background/`

Manifest V3 背景執行入口。

- `service-worker.js`：Composition Root，建立 Chrome adapters、Local Resolver
  classifier、blacklist checker、application services 與 listener。
- `download-listener.js`：監聽 `chrome.downloads.onCreated`，儘早 pause，執行決策，
  再 resume 或 cancel，並避免重複處理同一 download ID。

## `config/`

Extension 執行時讀取的 packaged 設定。

- `blocked-extensions.json`：受管制模型檔案副檔名，例如 `.onnx`、`.gguf`、`.pb`。
  命中只代表受管制檔案類型，不代表檔案具有惡意。

開發時應修改 repository 根目錄的 `config/blocked-extensions.json` 後重新 build；
不要只修改 `dist` 副本。

## `domain/`

核心資料模型與策略介面，不依賴 Chrome、DOM、PowerShell 或 storage 實作。

### `domain/download/`

- `download-context.js`：下載判斷輸入模型。
- `download-decision.js`：allow/block/error、reason code、network/risk 結果模型。
- `download-event.js`：保存至 storage 的安全事件模型。

### `domain/network/`

- `network-classification.js`：internal/external/unknown 結果格式。
- `network-classifier.js`：可替換 NetworkClassifier 介面。

### `domain/security/`

- `model-risk-checker.js`：可替換 ModelRiskChecker 介面。
- `model-risk-result.js`：safe/blocked/unknown 與命中副檔名結果格式。

TypeScript 的 `interface` / `type` 編譯後會被移除，因此部分 domain `.js` 可能是
空檔或很小，這是正常建置結果。

## `infrastructure/`

所有外部技術整合 adapter。

### `infrastructure/chrome/`

- `chrome-download-adapter.js`：封裝 downloads pause/resume/cancel/search。
- `chrome-storage-adapter.js`：封裝 `chrome.storage.local`。

### `infrastructure/logging/`

- `storage-event-repository.js`：保存、讀取與裁切最近下載安全事件。

### `infrastructure/network/`

- `local-resolver-api-classifier.js`：從 final URL / URL 取得 hostname，呼叫
  `http://127.0.0.1:17831/api/v1/network/classify`，驗證 response 後回傳分類。
- `mock-network-classifier.js`：開發測試用固定 classifier；目前 Service Worker 不使用。

### `infrastructure/security/`

- `blocked-extensions-config-loader.js`：載入並嚴格驗證 packaged blacklist JSON。
- `extension-blacklist-checker.js`：解析 filename / final URL / URL，以不分大小寫且
  支援多層副檔名的方式比對黑名單。

## `local-resolver-api/`

可與 `dist` 一起交付的本機 REST API，不是 Chrome Extension 資源入口。

- `local-resolver-api.ps1`：只綁定 `127.0.0.1:17831`；解析下載 hostname 的 IPv4，
  套用公司 10/11 第一 octet 規則；支援 Chrome OPTIONS / Private Network preflight。
- `README.md`：API endpoint、手動 health check 與 request 範例。

Chrome 不會自動執行 `.ps1`。測試人員必須先執行根目錄的
`start-local-resolver-api.cmd`。

## `popup/`

點選 Chrome 工具列 Extension 圖示後顯示的 UI。

- `popup.html`：畫面結構。
- `popup.css`：畫面樣式。
- `popup.js`：讀取 storage，顯示統計、最近事件、hostname、network strategy、
  resolved IPs、risk、action 與 reason code。

Popup 只讀紀錄，不能要求 Service Worker 取消任意下載。

## `shared/`

跨層共用且不綁定外部技術的工具。

- `constants.js`：storage keys、reason codes 與共用常數。
- `filename-utils.js`：候選檔名解析、URL decode、basename 與多層副檔名比對。
- `url-utils.js`：使用標準 URL API 解析 hostname，並安全化 log/UI URL。

## Chrome 直接入口與資料流

Chrome 直接載入或讀取的主要資源：

```text
manifest.json
background/service-worker.js
popup/popup.html
config/blocked-extensions.json
```

其餘 JavaScript 由 Service Worker 或 Popup 透過 ES modules 間接載入。

```text
Chrome download
  -> background/download-listener.js
  -> application/download-guard-service.js
       -> infrastructure/network/local-resolver-api-classifier.js
       -> infrastructure/security/extension-blacklist-checker.js
  -> infrastructure/chrome/chrome-download-adapter.js
  -> application/event-log-service.js
  -> infrastructure/logging/storage-event-repository.js
  -> chrome.storage.local
  -> popup/popup.js
```

## 開發維護規則

`dist` 是 build 產物。開發人員應修改 `src/`、repository 根目錄 `config/`、
`distribution/` 或 `manifest.json`，再執行：

```powershell
npm.cmd run typecheck
npm.cmd run build
```

Build 會清空並重建 `dist`，所以直接修改 `dist` 內容會在下次 build 被覆蓋。