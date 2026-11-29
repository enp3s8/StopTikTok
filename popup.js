const STRICT_PHRASE = "я трачу время зря";

document.addEventListener("DOMContentLoaded", () => {
  const masterBreaker = document.getElementById("master-breaker");
  const breakerTag = document.getElementById("breaker-tag");
  const statusLabel = document.getElementById("status-label");
  const todayCountEl = document.getElementById("today-count");
  const totalCountEl = document.getElementById("total-count");
  const mediaOnBtn = document.getElementById("media-on");
  const mediaOffBtn = document.getElementById("media-off");
  const strictOnBtn = document.getElementById("strict-on");
  const strictOffBtn = document.getElementById("strict-off");
  const strictBox = document.getElementById("strict-box");
  const strictInput = document.getElementById("strict-input");
  const errorHint = document.getElementById("error-hint");
  const strictCancel = document.getElementById("strict-cancel");
  const strictConfirm = document.getElementById("strict-confirm");
  const resetBtn = document.getElementById("reset-btn");

  const state = {
    enabled: true,
    blockMedia: false,
    strictMode: false
  };

  let pendingAction = null;

  function renderPowerState(enabled) {
    state.enabled = enabled;
    masterBreaker.classList.toggle("active", enabled);
    masterBreaker.classList.toggle("paused", !enabled);
    masterBreaker.setAttribute("aria-pressed", String(enabled));
    breakerTag.textContent = enabled ? "ВКЛ" : "ВЫКЛ";
    statusLabel.textContent = enabled ? "ЗАЩИТА АКТИВНА" : "ПРИОСТАНОВЛЕНО";
  }

  function renderSegment(onBtn, offBtn, isOn) {
    onBtn.classList.toggle("active", isOn);
    onBtn.setAttribute("aria-pressed", String(isOn));
    offBtn.classList.toggle("active", !isOn);
    offBtn.setAttribute("aria-pressed", String(!isOn));
  }

  function renderCounts(todayCount, blockedCount) {
    todayCountEl.textContent = String(todayCount);
    totalCountEl.textContent = String(blockedCount);
  }

  function sendRuntimeMessage(payload, callback) {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(payload, callback);
    } else if (callback) {
      callback();
    }
  }

  sendRuntimeMessage({ type: "GET_STATE" }, (stored) => {
    if (!stored) return;
    renderPowerState(Boolean(stored.enabled));
    state.blockMedia = Boolean(stored.blockMedia);
    state.strictMode = Boolean(stored.strictMode);
    renderSegment(mediaOnBtn, mediaOffBtn, state.blockMedia);
    renderSegment(strictOnBtn, strictOffBtn, state.strictMode);
    renderCounts(stored.todayCount ?? 0, stored.blockedCount ?? 0);
  });

  strictInput.addEventListener("paste", (e) => e.preventDefault());

  function askStrictConfirmation(onConfirm) {
    pendingAction = onConfirm;
    strictInput.value = "";
    strictInput.classList.remove("error");
    errorHint.classList.add("hidden");
    strictBox.classList.remove("hidden");
    strictInput.focus();
  }

  function closeStrictPanel() {
    strictBox.classList.add("hidden");
    errorHint.classList.add("hidden");
    strictInput.classList.remove("error");
    pendingAction = null;
  }

  masterBreaker.addEventListener("click", () => {
    const nextEnabled = !state.enabled;
    if (!nextEnabled && state.strictMode) {
      askStrictConfirmation(() => {
        sendRuntimeMessage({ type: "SET_ENABLED", enabled: false }, () => {
          renderPowerState(false);
        });
      });
      return;
    }

    sendRuntimeMessage({ type: "SET_ENABLED", enabled: nextEnabled }, () => {
      renderPowerState(nextEnabled);
    });
  });

  mediaOnBtn.addEventListener("click", () => {
    if (state.blockMedia) return;
    state.blockMedia = true;
    renderSegment(mediaOnBtn, mediaOffBtn, true);
    sendRuntimeMessage({ type: "SET_BLOCK_MEDIA", blockMedia: true });
  });

  mediaOffBtn.addEventListener("click", () => {
    if (!state.blockMedia) return;
    const disableMedia = () => {
      state.blockMedia = false;
      renderSegment(mediaOnBtn, mediaOffBtn, false);
      sendRuntimeMessage({ type: "SET_BLOCK_MEDIA", blockMedia: false });
    };

    if (state.strictMode) {
      askStrictConfirmation(disableMedia);
    } else {
      disableMedia();
    }
  });

  strictOnBtn.addEventListener("click", () => {
    if (state.strictMode) return;
    state.strictMode = true;
    renderSegment(strictOnBtn, strictOffBtn, true);
    if (typeof chrome !== "undefined" && chrome.storage) {
      chrome.storage.local.set({ strictMode: true });
    }
  });

  strictOffBtn.addEventListener("click", () => {
    if (!state.strictMode) return;
    askStrictConfirmation(() => {
      state.strictMode = false;
      renderSegment(strictOnBtn, strictOffBtn, false);
      if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.set({ strictMode: false });
      }
    });
  });

  strictCancel.addEventListener("click", closeStrictPanel);

  function submitConfirmation() {
    const normalized = strictInput.value.trim().toLowerCase().replace(/\s+/g, " ");
    if (normalized === STRICT_PHRASE) {
      const action = pendingAction;
      closeStrictPanel();
      if (action) action();
    } else {
      strictInput.classList.add("error");
      errorHint.classList.remove("hidden");
    }
  }

  strictConfirm.addEventListener("click", submitConfirmation);
  strictInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      submitConfirmation();
    }
  });

  resetBtn.addEventListener("click", () => {
    sendRuntimeMessage({ type: "RESET_STATS" }, (res) => {
      if (res) {
        renderCounts(res.todayCount, res.blockedCount);
      } else {
        renderCounts(0, 0);
      }
    });
  });
});
