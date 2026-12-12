(() => {
  const overlayId = "examos-strict-focus-overlay";
  let timer = null;

  function currentTimeMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function hostBlocked(hostname) {
    return ["youtube.com", "instagram.com", "facebook.com", "x.com", "twitter.com", "reddit.com"]
      .some((domain) => hostname === domain || hostname.endsWith("." + domain));
  }

  function timeValue(value) {
    if (!value) return null;
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  }

  function ensureOverlay(state) {
    if (!state?.isActiveStudyNow || !hostBlocked(location.hostname)) {
      const existing = document.getElementById(overlayId);
      if (existing) existing.remove();
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      document.documentElement.style.overflow = "";
      document.body && (document.body.style.overflow = "");
      return;
    }

    let overlay = document.getElementById(overlayId);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = overlayId;
      overlay.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;background:rgba(9,9,11,.97)!important;backdrop-filter:blur(24px)!important;display:flex!important;align-items:center!important;justify-content:center!important;font-family:system-ui,sans-serif!important;";
      overlay.innerHTML = `
        <div style="width:min(560px,calc(100vw - 32px));border:1px solid rgba(139,92,246,.45);border-radius:24px;background:rgba(24,24,27,.92);padding:32px;text-align:center;box-shadow:0 0 80px rgba(124,58,237,.28);">
          <div style="margin:0 auto 18px;width:56px;height:56px;border-radius:16px;background:rgba(124,58,237,.18);display:flex;align-items:center;justify-content:center;font-size:28px;">◉</div>
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:.18em;color:#c4b5fd;font-weight:800;">ExamOS Strict Focus</div>
          <h1 style="margin:12px 0 8px;font-size:28px;color:#fafafa;">Study mode is active</h1>
          <p id="examos-topic" style="margin:0;color:#d4d4d8;"></p>
          <div id="examos-time" style="margin:22px auto 0;width:180px;height:180px;border-radius:50%;border:10px solid #7c3aed;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800;color:#fafafa;box-shadow:0 0 35px rgba(124,58,237,.25);"></div>
          <p style="margin:18px 0 0;color:#71717a;font-size:13px;">Return to your study tab. This lock ends only when the study block ends or this tab is closed.</p>
        </div>`;
      document.documentElement.appendChild(overlay);
      document.documentElement.style.overflow = "hidden";
      document.body && (document.body.style.overflow = "hidden");

      try {
        const context = new AudioContext();
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.08, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.35);
      } catch (error) {
        void error;
      }
    }

    overlay.querySelector("#examos-topic").textContent = state.currentTopic || "Active study block";
    const end = timeValue(state.blockEnd);
    const remaining = Math.max(0, end - currentTimeMinutes());
    overlay.querySelector("#examos-time").textContent = `${remaining}m`;

    if (!timer) {
      timer = setInterval(() => {
        chrome.storage.local.get(["focusState"], (data) => ensureOverlay(data.focusState));
      }, 1000);
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.focusState) ensureOverlay(changes.focusState.newValue);
  });
  chrome.storage.local.get(["focusState"], (data) => ensureOverlay(data.focusState));

  setInterval(() => {
    const overlay = document.getElementById(overlayId);
    if (overlay) return;
    chrome.storage.local.get(["focusState"], (data) => ensureOverlay(data.focusState));
  }, 1000);

  new MutationObserver(() => {
    chrome.storage.local.get(["focusState"], (data) => {
      if (data.focusState?.isActiveStudyNow && hostBlocked(location.hostname)) ensureOverlay(data.focusState);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
