const STORAGE_KEYS = {
  ITEMS: "coolingItems",
  SETTINGS: "settings",
  STATS: "stats",
  SITE_STATS: "siteStats"
};

const DEFAULT_SETTINGS = {
  minPriceOnly: true,
  minPrice: 100,
  testMode: false,
  todayMutedUntil: 0
};

const DEFAULT_STATS = {
  totalSavedAmount: 0,
  preventedCount: 0,
  currentCoolingCount: 0,
  proceedCount: 0,
  successRate: 0
};

chrome.runtime.onInstalled.addListener(() => {
  void initializeStorage();
});

chrome.runtime.onStartup.addListener(() => {
  void reconcileCoolingItems();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void handleMessage(message).then((result) => {
    sendResponse(result);
  }).catch((error) => {
    console.error("[Cool-Down Box] Background error:", error);
    sendResponse({ ok: false, error: String(error) });
  });

  return true;
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "quick-add-current-page") {
    return;
  }

  void handleQuickAddCommand();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (!alarm.name.startsWith("cooldown:")) {
    return;
  }
  void finalizeCooldown(alarm.name.replace("cooldown:", ""));
});

async function initializeStorage() {
  const data = await chrome.storage.local.get(Object.values(STORAGE_KEYS));
  const patch = {};

  if (!Array.isArray(data[STORAGE_KEYS.ITEMS])) {
    patch[STORAGE_KEYS.ITEMS] = [];
  }
  if (!data[STORAGE_KEYS.SETTINGS]) {
    patch[STORAGE_KEYS.SETTINGS] = DEFAULT_SETTINGS;
  }
  if (!data[STORAGE_KEYS.STATS]) {
    patch[STORAGE_KEYS.STATS] = DEFAULT_STATS;
  }
  if (!data[STORAGE_KEYS.SITE_STATS]) {
    patch[STORAGE_KEYS.SITE_STATS] = {};
  }

  if (Object.keys(patch).length > 0) {
    await chrome.storage.local.set(patch);
  }

  await reconcileCoolingItems();
}

async function handleMessage(message) {
  switch (message?.type) {
    case "SAVE_COOLING_ITEM":
      return saveCoolingItem(message.payload);
    case "GET_DASHBOARD_STATS":
      return getDashboardStats();
    case "GET_SITE_STATS":
      return getSiteStats(message.payload?.host);
    case "UPDATE_SETTINGS":
      await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, ...(message.payload || {}) } });
      return { ok: true };
    case "RECORD_PROCEED_PURCHASE":
      return recordProceedPurchase(message.payload || {});
    default:
      return { ok: false, error: "Unsupported message type" };
  }
}

async function handleQuickAddCommand() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const tab = tabs[0];
  if (!tab?.id) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "QUICK_ADD_CURRENT_PAGE" });
  } catch (error) {
    console.warn("[Cool-Down Box] Shortcut quick-add failed:", error);
  }
}

async function saveCoolingItem(payload) {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.ITEMS,
    STORAGE_KEYS.STATS,
    STORAGE_KEYS.SITE_STATS
  ]);

  const items = Array.isArray(data[STORAGE_KEYS.ITEMS]) ? data[STORAGE_KEYS.ITEMS] : [];
  const stats = { ...DEFAULT_STATS, ...(data[STORAGE_KEYS.STATS] || {}) };
  const siteStats = { ...(data[STORAGE_KEYS.SITE_STATS] || {}) };
  const host = payload?.blockedHost || extractHost(payload?.url);

  const item = {
    id: crypto.randomUUID(),
    status: "COOLING",
    createdAt: Date.now(),
    reasons: [],
    ...payload
  };

  items.unshift(item);
  stats.preventedCount += 1;
  stats.currentCoolingCount = items.filter((entry) => entry.status === "COOLING").length;
  stats.successRate = calculateSuccessRate(stats);

  const currentSiteStats = siteStats[host] || { blockedCount: 0, savedCount: 0, proceedCount: 0 };
  currentSiteStats.blockedCount += 1;
  currentSiteStats.savedCount += 1;
  siteStats[host] = currentSiteStats;

  await chrome.storage.local.set({
    [STORAGE_KEYS.ITEMS]: items,
    [STORAGE_KEYS.STATS]: stats,
    [STORAGE_KEYS.SITE_STATS]: siteStats
  });

  await scheduleCooldownAlarm(item);
  await mockSyncWithMiniProgram(item);

  return {
    ok: true,
    item,
    stats
  };
}

async function getDashboardStats() {
  await reconcileCoolingItems();
  const data = await chrome.storage.local.get([STORAGE_KEYS.STATS, STORAGE_KEYS.ITEMS]);
  const items = Array.isArray(data[STORAGE_KEYS.ITEMS]) ? data[STORAGE_KEYS.ITEMS] : [];
  const stats = {
    ...DEFAULT_STATS,
    ...(data[STORAGE_KEYS.STATS] || {})
  };
  stats.currentCoolingCount = items.filter((item) => item.status === "COOLING").length;
  stats.successRate = calculateSuccessRate(stats);
  await chrome.storage.local.set({ [STORAGE_KEYS.STATS]: stats });
  return { ok: true, stats };
}

async function getSiteStats(host) {
  const data = await chrome.storage.local.get([STORAGE_KEYS.SITE_STATS]);
  const siteStats = data[STORAGE_KEYS.SITE_STATS] || {};
  return {
    ok: true,
    siteStats: siteStats[host] || { blockedCount: 0, savedCount: 0, proceedCount: 0 }
  };
}

async function recordProceedPurchase(payload) {
  const data = await chrome.storage.local.get([STORAGE_KEYS.STATS, STORAGE_KEYS.SITE_STATS]);
  const stats = { ...DEFAULT_STATS, ...(data[STORAGE_KEYS.STATS] || {}) };
  const siteStats = { ...(data[STORAGE_KEYS.SITE_STATS] || {}) };
  const host = payload?.host || extractHost(payload?.url);

  stats.proceedCount += 1;
  stats.successRate = calculateSuccessRate(stats);

  const currentSiteStats = siteStats[host] || { blockedCount: 0, savedCount: 0, proceedCount: 0 };
  currentSiteStats.proceedCount += 1;
  siteStats[host] = currentSiteStats;

  await chrome.storage.local.set({
    [STORAGE_KEYS.STATS]: stats,
    [STORAGE_KEYS.SITE_STATS]: siteStats
  });

  return { ok: true, stats };
}

async function reconcileCoolingItems() {
  const data = await chrome.storage.local.get([STORAGE_KEYS.ITEMS, STORAGE_KEYS.STATS]);
  const items = Array.isArray(data[STORAGE_KEYS.ITEMS]) ? data[STORAGE_KEYS.ITEMS] : [];
  const stats = { ...DEFAULT_STATS, ...(data[STORAGE_KEYS.STATS] || {}) };
  let changed = false;

  for (const item of items) {
    if (item.status === "COOLING" && Number(item.cooldownEndAt || 0) <= Date.now()) {
      item.status = "PENDING_JUDGMENT";
      changed = true;
      await notifyCooldownFinished(item);
      await mockSyncWithMiniProgram({ ...item, syncEvent: "cooldown-finished" });
    } else if (item.status === "COOLING") {
      await scheduleCooldownAlarm(item);
    }
  }

  stats.currentCoolingCount = items.filter((item) => item.status === "COOLING").length;
  stats.totalSavedAmount = items
    .filter((item) => item.status === "PENDING_JUDGMENT" || item.status === "NO_BUY_CONFIRMED")
    .reduce((sum, item) => sum + Number(item.priceValue || 0), 0);
  stats.successRate = calculateSuccessRate(stats);

  if (changed) {
    await chrome.storage.local.set({
      [STORAGE_KEYS.ITEMS]: items,
      [STORAGE_KEYS.STATS]: stats
    });
  } else {
    await chrome.storage.local.set({ [STORAGE_KEYS.STATS]: stats });
  }
}

async function scheduleCooldownAlarm(item) {
  const when = Number(item.cooldownEndAt || 0);
  if (!when || when <= Date.now()) {
    return;
  }
  await chrome.alarms.create(`cooldown:${item.id}`, { when });
}

async function finalizeCooldown(itemId) {
  const data = await chrome.storage.local.get([STORAGE_KEYS.ITEMS, STORAGE_KEYS.STATS]);
  const items = Array.isArray(data[STORAGE_KEYS.ITEMS]) ? data[STORAGE_KEYS.ITEMS] : [];
  const stats = { ...DEFAULT_STATS, ...(data[STORAGE_KEYS.STATS] || {}) };
  const item = items.find((entry) => entry.id === itemId);

  if (!item || item.status !== "COOLING") {
    return;
  }

  item.status = "PENDING_JUDGMENT";
  stats.currentCoolingCount = items.filter((entry) => entry.status === "COOLING").length;
  stats.totalSavedAmount = items
    .filter((entry) => entry.status === "PENDING_JUDGMENT" || entry.status === "NO_BUY_CONFIRMED")
    .reduce((sum, entry) => sum + Number(entry.priceValue || 0), 0);
  stats.successRate = calculateSuccessRate(stats);

  await chrome.storage.local.set({
    [STORAGE_KEYS.ITEMS]: items,
    [STORAGE_KEYS.STATS]: stats
  });

  await notifyCooldownFinished(item);
  await mockSyncWithMiniProgram({ ...item, syncEvent: "cooldown-finished" });
}

async function notifyCooldownFinished(item) {
  try {
    await chrome.notifications.create(`cooldown-finished:${item.id}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "冷静期结束了",
      message: `${item.title || "这件商品"} 已完成 ${item.cooldownDays || 3} 天冷静期，回来再判断一次要不要买。`
    });
  } catch (error) {
    console.warn("[Cool-Down Box] Notification failed:", error);
  }
}

async function mockSyncWithMiniProgram(item) {
  const syncLog = {
    id: item.id,
    title: item.title,
    platform: item.platform,
    syncedAt: Date.now(),
    status: item.status || "COOLING"
  };

  try {
    const data = await chrome.storage.local.get(["miniProgramSyncLog"]);
    const list = Array.isArray(data.miniProgramSyncLog) ? data.miniProgramSyncLog : [];
    list.unshift(syncLog);
    await chrome.storage.local.set({ miniProgramSyncLog: list.slice(0, 50) });
  } catch (error) {
    console.warn("[Cool-Down Box] Mock sync failed:", error);
  }
}

function calculateSuccessRate(stats) {
  const totalDecisions = Number(stats.preventedCount || 0) + Number(stats.proceedCount || 0);
  if (totalDecisions === 0) {
    return 0;
  }
  return Number(((Number(stats.preventedCount || 0) / totalDecisions) * 100).toFixed(1));
}

function extractHost(url) {
  try {
    return url ? new URL(url).hostname : "unknown";
  } catch (_error) {
    return "unknown";
  }
}
