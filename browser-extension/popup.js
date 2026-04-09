const DEFAULT_SETTINGS = {
  minPriceOnly: true,
  minPrice: 100,
  testMode: false,
  todayMutedUntil: 0
};

const statsContainer = document.getElementById("stats");
const preview = document.getElementById("page-preview");
const previewTitle = document.getElementById("preview-title");
const previewMeta = document.getElementById("preview-meta");
const previewImage = document.getElementById("preview-image");
const previewFallback = document.getElementById("preview-image-fallback");
const cooldownDaysInput = document.getElementById("cooldown-days");
const quickAddButton = document.getElementById("quick-add");
const openModalButton = document.getElementById("open-modal");
const saveSettingsButton = document.getElementById("save-settings");
const statusNode = document.getElementById("status");
const minPriceInput = document.getElementById("min-price");
const minPriceOnlyInput = document.getElementById("min-price-only");
const testModeInput = document.getElementById("test-mode");

let activeTabId = null;
let currentProduct = null;

init().catch((error) => {
  console.error("[Cool-Down Box] Popup init failed:", error);
  setStatus("初始化失败，请刷新后重试");
});

async function init() {
  const [{ id }] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = id;

  await Promise.all([
    loadDashboard(),
    loadSettings(),
    loadCurrentPagePreview()
  ]);

  quickAddButton.addEventListener("click", onQuickAdd);
  openModalButton.addEventListener("click", onOpenModal);
  saveSettingsButton.addEventListener("click", onSaveSettings);
}

async function loadDashboard() {
  const response = await chrome.runtime.sendMessage({ type: "GET_DASHBOARD_STATS" });
  const stats = response?.stats || {
    totalSavedAmount: 0,
    preventedCount: 0,
    currentCoolingCount: 0,
    successRate: 0
  };

  const cards = [
    { label: "当前冷静中", value: String(stats.currentCoolingCount) },
    { label: "成功拦截", value: String(stats.preventedCount) },
    { label: "省下金额", value: `¥${Number(stats.totalSavedAmount || 0).toFixed(0)}` },
    { label: "冷静成功率", value: `${Math.round(Number(stats.successRate || 0))}%` }
  ];

  statsContainer.innerHTML = cards.map((card) => `
    <div class="stat-card">
      <div class="stat-value">${escapeHtml(card.value)}</div>
      <div class="stat-label">${escapeHtml(card.label)}</div>
    </div>
  `).join("");
}

async function loadSettings() {
  const data = await chrome.storage.local.get(["settings"]);
  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  minPriceInput.value = String(settings.minPrice);
  minPriceOnlyInput.checked = Boolean(settings.minPriceOnly);
  testModeInput.checked = Boolean(settings.testMode);
}

async function loadCurrentPagePreview() {
  if (!activeTabId) {
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(activeTabId, { type: "PING_PRODUCT_INFO" });
    currentProduct = response?.product || null;
  } catch (error) {
    currentProduct = null;
  }

  renderPreview(currentProduct);
}

function renderPreview(product) {
  if (!product) {
    preview.classList.remove("is-visible");
    previewTitle.textContent = "未检测到商品信息";
    previewMeta.textContent = "请在商品详情页打开插件";
    previewImage.hidden = true;
    previewFallback.hidden = false;
    return;
  }

  preview.classList.add("is-visible");
  previewTitle.textContent = product.title || "未命名商品";
  previewMeta.textContent = `${product.price || "价格待确认"} · ${platformLabel(product.platform)}`;

  if (product.image) {
    previewImage.src = product.image;
    previewImage.hidden = false;
    previewFallback.hidden = true;
  } else {
    previewImage.hidden = true;
    previewFallback.hidden = false;
  }
}

async function onQuickAdd() {
  if (!activeTabId) {
    setStatus("未找到当前标签页");
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(activeTabId, { type: "PING_PRODUCT_INFO" });
    const item = response?.product;
    if (!item) {
      setStatus("当前页面未检测到商品信息");
      return;
    }

    await chrome.runtime.sendMessage({
      type: "SAVE_COOLING_ITEM",
      payload: buildCoolingPayload(item, Number(cooldownDaysInput.value || 5), "popup-quick-add")
    });

    setStatus("已加入冷静仓");
    await loadDashboard();
  } catch (error) {
    console.error("[Cool-Down Box] Popup quick add failed:", error);
    setStatus("加入失败，请确认内容脚本已注入");
  }
}

async function onOpenModal() {
  if (!activeTabId) {
    setStatus("未找到当前标签页");
    return;
  }

  try {
    await chrome.tabs.sendMessage(activeTabId, { type: "OPEN_INTERCEPTION_MODAL" });
    window.close();
  } catch (error) {
    console.error("[Cool-Down Box] Failed to open modal:", error);
    setStatus("无法在当前页面打开测试弹窗");
  }
}

async function onSaveSettings() {
  const settings = {
    minPriceOnly: minPriceOnlyInput.checked,
    minPrice: Number(minPriceInput.value || 0),
    testMode: testModeInput.checked,
    todayMutedUntil: 0
  };

  await chrome.storage.local.set({ settings });
  await chrome.runtime.sendMessage({
    type: "UPDATE_SETTINGS",
    payload: settings
  });

  if (activeTabId) {
    try {
      await chrome.tabs.sendMessage(activeTabId, {
        type: "SETTINGS_UPDATED",
        settings
      });
    } catch (_error) {
      // The active tab may not be one of the matching commerce sites.
    }
  }

  setStatus("设置已保存");
}

function buildCoolingPayload(item, cooldownDays, source) {
  const now = Date.now();
  return {
    title: item.title || "未命名商品",
    price: item.price || "价格待确认",
    priceValue: Number(item.priceValue || 0),
    image: item.image || "",
    url: item.url || "",
    platform: item.platform || "generic",
    cooldownDays,
    source,
    reasons: [],
    blockedHost: item.url ? new URL(item.url).hostname : "",
    createdAt: now,
    cooldownEndAt: now + cooldownDays * 24 * 60 * 60 * 1000
  };
}

function platformLabel(platform) {
  const labels = {
    taobao: "淘宝",
    tmall: "天猫",
    jd: "京东",
    pdd: "拼多多",
    xhs: "小红书",
    generic: "网页"
  };
  return labels[platform] || "网页";
}

function setStatus(message) {
  statusNode.textContent = message;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
