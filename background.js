const MAIN_RULESET = "tiktok_main";
const EXTRA_RULESET = "tiktok_extra";

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const DEFAULT_STATE = {
  enabled: true,
  blockMedia: false,
  strictMode: false,
  blockedCount: 0,
  todayCount: 0,
  todayDate: getTodayKey()
};

async function syncRulesets(enabled, blockMedia) {
  const enableRulesetIds = [];
  const disableRulesetIds = [];

  if (enabled) {
    enableRulesetIds.push(MAIN_RULESET);
    if (blockMedia) {
      enableRulesetIds.push(EXTRA_RULESET);
    } else {
      disableRulesetIds.push(EXTRA_RULESET);
    }
  } else {
    disableRulesetIds.push(MAIN_RULESET, EXTRA_RULESET);
  }

  await chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds,
    disableRulesetIds
  });

  if (enabled) {
    const tabs = await chrome.tabs.query({
      url: ["*://*.tiktok.com/*", "*://tiktok.com/*"]
    });
    const blockedUrl = chrome.runtime.getURL("blocked.html");
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs.update(tab.id, { url: blockedUrl });
      }
    }
  }
}

async function readNormalizedState() {
  const today = getTodayKey();
  const state = await chrome.storage.local.get({
    ...DEFAULT_STATE,
    todayDate: today
  });

  if (state.todayDate !== today) {
    state.todayCount = 0;
    state.todayDate = today;
    await chrome.storage.local.set({ todayCount: 0, todayDate: today });
  }

  return state;
}

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_STATE));
  const nextState = { ...DEFAULT_STATE, ...stored };
  await chrome.storage.local.set(nextState);
  await syncRulesets(nextState.enabled, nextState.blockMedia);
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await readNormalizedState();
  await syncRulesets(state.enabled, state.blockMedia);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_STATE") {
    readNormalizedState().then((state) => sendResponse(state));
    return true;
  }

  if (message.type === "SET_ENABLED") {
    const enabled = Boolean(message.enabled);
    readNormalizedState().then((state) =>
      chrome.storage.local
        .set({ enabled })
        .then(() => syncRulesets(enabled, state.blockMedia))
        .then(() => sendResponse({ ok: true }))
    );
    return true;
  }

  if (message.type === "SET_BLOCK_MEDIA") {
    const blockMedia = Boolean(message.blockMedia);
    readNormalizedState().then((state) =>
      chrome.storage.local
        .set({ blockMedia })
        .then(() => syncRulesets(state.enabled, blockMedia))
        .then(() => sendResponse({ ok: true }))
    );
    return true;
  }

  if (message.type === "INCREMENT_BLOCKED") {
    readNormalizedState().then((state) => {
      const blockedCount = state.blockedCount + 1;
      const todayCount = state.todayCount + 1;
      return chrome.storage.local
        .set({ blockedCount, todayCount, todayDate: state.todayDate })
        .then(() => sendResponse({ blockedCount, todayCount }));
    });
    return true;
  }

  if (message.type === "RESET_STATS") {
    const todayDate = getTodayKey();
    chrome.storage.local
      .set({ blockedCount: 0, todayCount: 0, todayDate })
      .then(() => sendResponse({ blockedCount: 0, todayCount: 0 }));
    return true;
  }
});
