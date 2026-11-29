(function () {
  chrome.storage.local.get({ enabled: true, blockMedia: false }, ({ enabled, blockMedia }) => {
    if (!enabled) return;
    const isSubFrame = window.top !== window.self;
    const isShortHost = /^(vm|vt)\.tiktok\.com$/i.test(window.location.hostname);
    if ((isSubFrame || isShortHost) && !blockMedia) return;

    window.stop();
    window.location.replace(chrome.runtime.getURL("blocked.html"));
  });
})();
