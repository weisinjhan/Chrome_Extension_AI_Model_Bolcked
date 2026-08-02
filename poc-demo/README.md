# POC Demo

This directory is independent from the extension build. The manifest and files
under `src/` do not import or reference it.

Start the zero-dependency Node.js server from the repository root:

```powershell
npm.cmd run demo
```

Then open `http://localhost:8080`.

The page supports fixed fixtures and a custom HTTP/HTTPS URL form. Custom
downloads are launched through a local 302 redirect so the development-only
classifier can read the selected `internal`, `external`, or `unknown` mode
from the original localhost URL. This is a simulation, not DNS resolution.

Demo classification is disabled by default. A validated request from the
localhost:8080 demo bridge enables it before starting a demo download through
`chrome.downloads.download()`. It can also be enabled manually for debugging:

```js
chrome.storage.local.set({ demoMode: true })
```

Disable it after testing:

```js
chrome.storage.local.set({ demoMode: false })
```

The extension content script is restricted to localhost/127.0.0.1 and checks
that the page is on port 8080. It can show the latest completed event and send
only a validated `START_DEMO_DOWNLOAD` request. The service worker independently
validates the sender, launcher URL, target protocol, and network type before it
calls `chrome.downloads.download()`. The page cannot provide a download ID or
request cancellation of another download.
