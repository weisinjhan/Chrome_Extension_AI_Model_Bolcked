(() => {
  const requestType = "AI_GUARD_DEMO_DOWNLOAD_REQUEST";
  const responseType = "AI_GUARD_DEMO_DOWNLOAD_RESPONSE";
  const form = document.getElementById("download-form");
  const urlInput = document.getElementById("download-url");
  const networkSelect = document.getElementById("network-type");
  const message = document.getElementById("form-message");

  if (!(form instanceof HTMLFormElement) ||
      !(urlInput instanceof HTMLInputElement) ||
      !(networkSelect instanceof HTMLSelectElement) ||
      !(message instanceof HTMLElement)) {
    return;
  }

  function startDownload(targetValue, network) {
    let target;
    try {
      target = new URL(targetValue, window.location.origin);
    } catch {
      message.textContent = "請輸入合法的完整網址。";
      return false;
    }

    if (target.protocol !== "http:" && target.protocol !== "https:") {
      message.textContent = "只允許 HTTP 或 HTTPS 網址。";
      return false;
    }

    if (network !== "internal" && network !== "external" && network !== "unknown") {
      message.textContent = "網路類型無效。";
      return false;
    }

    const launcher = new URL("/redirect", window.location.origin);
    launcher.searchParams.set("target", target.toString());
    launcher.searchParams.set("demoNetwork", network);
    window.postMessage({ type: requestType, launcherUrl: launcher.toString() }, window.location.origin);
    message.textContent = "正在請 Extension 啟動下載…";
    return true;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    message.textContent = "";
    startDownload(urlInput.value.trim(), networkSelect.value);
  });

  document.querySelectorAll("a[data-demo-network]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const network = link.getAttribute("data-demo-network");
      const target = link.getAttribute("href");
      if (network !== null && target !== null) startDownload(target, network);
    });
  });

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin ||
        typeof event.data !== "object" || event.data === null || event.data.type !== responseType) {
      return;
    }
    message.textContent = event.data.ok === true
      ? "下載已啟動，等待 Extension 判斷結果。"
      : "Extension 無法啟動下載。請重新載入 Extension 與本頁。";
  });
})();
