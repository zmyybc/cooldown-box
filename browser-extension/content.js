const BUY_BUTTON_SELECTORS = [
  ".tb-btn-buy",
  ".tm-buy-now",
  '[data-spm="buybutton"]',
  ".btn-buy",
  ".purchase-btn",
  '[data-hook="buy_button"]',
  ".pdd-btn-buy",
  '[data-testid="buy-btn"]',
  ".buy-now",
  ".add-to-cart",
  ".sku-buy-button",
  ".submit-btn",
  "button",
  "a[role='button']",
  "a",
  "[role='button']",
  "input[type='button']",
  "input[type='submit']"
];

const BUY_TEXT_PATTERNS = [
  "立即购买",
  "马上购买",
  "去购买",
  "提交订单",
  "立即下单",
  "抢购",
  "Buy Now",
  "Purchase",
  "立即抢购"
];

const CART_TEXT_PATTERNS = [
  "加入购物车",
  "加购",
  "加入清单",
  "Add to Cart"
];

const REASON_TIPS = [
  "家里已经有功能相似的东西了",
  "这笔钱留给更重要的计划会更舒服",
  "现在是情绪消费，不是明确需求",
  "等 72 小时后再看，大概率没那么想要",
  "如果它没有打折，我还会买吗？"
];

const DEFAULT_SETTINGS = {
  minPriceOnly: true,
  minPrice: 100,
  testMode: false,
  todayMutedUntil: 0
};

const state = {
  settings: { ...DEFAULT_SETTINGS },
  sessionBypassTarget: null,
  modalOpen: false,
  currentItem: null,
  stylesLoaded: false
};

let shadowHost = null;
let shadowRoot = null;
let modalCleanup = null;

boot().catch((error) => {
  console.error("[Cool-Down Box] Failed to initialize content script:", error);
});

async function boot() {
  await loadSettings();
  attachGlobalInterceptors();
  observeDynamicButtons();
  registerRuntimeListeners();
}

async function loadSettings() {
  try {
    const data = await chrome.storage.local.get(["settings"]);
    state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  } catch (error) {
    console.warn("[Cool-Down Box] Failed to load settings:", error);
  }
}

function registerRuntimeListeners() {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "PING_PRODUCT_INFO") {
      sendResponse({ ok: true, product: extractProductInfo() });
      return true;
    }

    if (message?.type === "QUICK_ADD_CURRENT_PAGE") {
      void quickAddCurrentPage(sendResponse);
      return true;
    }

    if (message?.type === "OPEN_INTERCEPTION_MODAL") {
      const item = extractProductInfo();
      void showInterceptionModal(item, null);
      sendResponse({ ok: true, item });
      return true;
    }

    if (message?.type === "SETTINGS_UPDATED") {
      state.settings = { ...DEFAULT_SETTINGS, ...(message.settings || {}) };
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });

  window.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "c") {
      event.preventDefault();
      void quickAddCurrentPage();
    }
  }, true);
}

async function quickAddCurrentPage(sendResponse) {
  const item = extractProductInfo();
  try {
    const response = await chrome.runtime.sendMessage({
      type: "SAVE_COOLING_ITEM",
      payload: buildCoolingPayload(item, 3, "keyboard-shortcut")
    });
    toast("已加入冷静仓");
    sendResponse?.({ ok: true, response, item });
  } catch (error) {
    console.error("[Cool-Down Box] Quick add failed:", error);
    toast("加入失败，请稍后重试");
    sendResponse?.({ ok: false, error: String(error) });
  }
}

function attachGlobalInterceptors() {
  ["click", "touchstart"].forEach((eventName) => {
    document.addEventListener(eventName, handlePurchaseIntent, true);
  });
}

function observeDynamicButtons() {
  const observer = new MutationObserver(() => {
    if (state.modalOpen) {
      return;
    }
    markLikelyBuyButtons(document.body);
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "id", "role", "data-spm", "data-hook", "data-testid", "value"]
  });

  markLikelyBuyButtons(document.body);
}

function markLikelyBuyButtons(root) {
  if (!root?.querySelectorAll) {
    return;
  }

  const candidates = root.querySelectorAll(BUY_BUTTON_SELECTORS.join(","));
  for (const element of candidates) {
    if (isPurchaseElement(element)) {
      element.dataset.cooldownBoxCandidate = "1";
    }
  }
}

function handlePurchaseIntent(event) {
  if (!(event.target instanceof Element)) {
    return;
  }

  const target = event.target.closest(BUY_BUTTON_SELECTORS.join(","));
  if (!target || !isPurchaseElement(target)) {
    return;
  }

  if (state.sessionBypassTarget === target) {
    state.sessionBypassTarget = null;
    return;
  }

  const now = Date.now();
  if (state.settings.todayMutedUntil > now) {
    return;
  }

  const item = extractProductInfo();
  if (!shouldIntercept(item)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  void showInterceptionModal(item, target);
}

function shouldIntercept(item) {
  if (state.settings.testMode) {
    return true;
  }

  const price = Number(item.priceValue || 0);
  if (state.settings.minPriceOnly && Number.isFinite(price) && price > 0 && price < Number(state.settings.minPrice || 0)) {
    return false;
  }

  return true;
}

function isPurchaseElement(element) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  if (state.settings.testMode) {
    return true;
  }

  const text = getElementLabel(element).toLowerCase();
  const classes = `${element.className || ""} ${element.id || ""}`.toLowerCase();
  const attrText = [
    element.getAttribute("aria-label"),
    element.getAttribute("data-spm"),
    element.getAttribute("data-hook"),
    element.getAttribute("data-testid"),
    element.getAttribute("value")
  ].filter(Boolean).join(" ").toLowerCase();

  return [...BUY_TEXT_PATTERNS, ...CART_TEXT_PATTERNS].some((pattern) => text.includes(pattern.toLowerCase()))
    || /(buy|purchase|checkout|cart|order|下单|购买|加购|购物车|结算|抢购)/.test(`${text} ${classes} ${attrText}`);
}

function getElementLabel(element) {
  return (element.innerText || element.textContent || "").replace(/\s+/g, " ").trim();
}

function detectPlatform() {
  const host = location.hostname;
  if (host.includes("taobao.com")) return "taobao";
  if (host.includes("tmall.com")) return "tmall";
  if (host.includes("jd.com")) return "jd";
  if (host.includes("pinduoduo.com") || host.includes("yangkeduo.com")) return "pdd";
  if (host.includes("xiaohongshu.com")) return "xhs";
  return "generic";
}

function extractPrice() {
  const selectors = [
    "[class*='price']",
    "[id*='price']",
    "[data-price]",
    ".tm-price",
    ".price",
    ".notranslate",
    ".Price--priceInt",
    ".skc-price",
    ".discount-price"
  ];

  const found = [];
  for (const selector of selectors) {
    const nodes = document.querySelectorAll(selector);
    for (const node of nodes) {
      const text = (node.textContent || node.getAttribute("content") || node.getAttribute("data-price") || "").trim();
      const parsed = parsePriceValue(text);
      if (parsed > 0) {
        found.push({
          raw: normalizePriceDisplay(text, parsed),
          value: parsed
        });
      }
    }
  }

  if (found.length === 0) {
    const bodyText = document.body?.innerText?.slice(0, 3000) || "";
    const fallback = parsePriceValue(bodyText);
    if (fallback > 0) {
      return { raw: `¥${fallback.toFixed(2)}`, value: fallback };
    }
    return { raw: "价格待确认", value: 0 };
  }

  found.sort((a, b) => a.value - b.value);
  return found[0];
}

function parsePriceValue(text) {
  if (!text) {
    return 0;
  }

  const normalized = text.replace(/[,，]/g, "");
  const match = normalized.match(/(?:¥|￥|CNY|RMB|\$)?\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
  return match ? Number(match[1]) : 0;
}

function normalizePriceDisplay(text, numericValue) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (/¥|￥|CNY|RMB/.test(compact)) {
    return compact;
  }
  return `¥${numericValue.toFixed(2)}`;
}

function extractImage() {
  const selectors = [
    'meta[property="og:image"]',
    'meta[name="og:image"]',
    ".main-image img",
    "#J_ImgBooth",
    ".tb-gallery img",
    ".sku-image img",
    ".product-intro img",
    ".goods-info img",
    "img"
  ];

  for (const selector of selectors) {
    const node = document.querySelector(selector);
    if (!node) {
      continue;
    }

    const src = node.getAttribute?.("content")
      || node.getAttribute?.("src")
      || node.getAttribute?.("data-src")
      || node.getAttribute?.("data-lazy-img");

    if (src) {
      return new URL(src, location.href).href;
    }
  }

  return "";
}

function extractTitle() {
  const selectors = [
    'meta[property="og:title"]',
    'meta[name="title"]',
    "h1",
    ".item-title",
    ".product-title",
    ".sku-name",
    ".tb-main-title",
    ".title"
  ];

  for (const selector of selectors) {
    const node = document.querySelector(selector);
    if (!node) {
      continue;
    }
    const text = node.getAttribute?.("content") || node.textContent;
    if (text?.trim()) {
      return text.trim();
    }
  }

  return document.title.replace(/\s*[-|_].*$/, "").trim() || "未命名商品";
}

function extractProductInfo() {
  const price = extractPrice();
  return {
    title: extractTitle(),
    price: price.raw,
    priceValue: price.value,
    image: extractImage(),
    url: window.location.href,
    platform: detectPlatform()
  };
}

function buildCoolingPayload(item, cooldownDays, source, extra = {}) {
  const now = Date.now();
  return {
    title: item.title || "未命名商品",
    price: item.price || "价格待确认",
    priceValue: Number(item.priceValue || 0),
    image: item.image || "",
    url: item.url || location.href,
    platform: item.platform || detectPlatform(),
    cooldownDays,
    source,
    reasons: extra.reasons || [],
    blockedHost: location.hostname,
    createdAt: now,
    cooldownEndAt: now + cooldownDays * 24 * 60 * 60 * 1000
  };
}

async function ensureShadowRoot() {
  if (shadowRoot) {
    return shadowRoot;
  }

  shadowHost = document.createElement("div");
  shadowHost.id = "cooldown-box-shadow-host";
  shadowHost.style.position = "fixed";
  shadowHost.style.inset = "0";
  shadowHost.style.zIndex = "2147483647";
  shadowHost.style.pointerEvents = "none";
  document.documentElement.appendChild(shadowHost);

  shadowRoot = shadowHost.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = await loadStylesheetText();
  shadowRoot.appendChild(style);

  return shadowRoot;
}

async function loadStylesheetText() {
  if (state.stylesLoaded && shadowRoot?.querySelector("style")) {
    return shadowRoot.querySelector("style").textContent || "";
  }

  try {
    const response = await fetch(chrome.runtime.getURL("styles.css"));
    const css = await response.text();
    state.stylesLoaded = true;
    return css;
  } catch (error) {
    console.warn("[Cool-Down Box] Failed to fetch styles.css, using fallback styles.", error);
    return `
      .cdb-overlay{position:fixed;inset:0;background:rgba(14,21,18,.32);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;pointer-events:auto}
      .cdb-modal{width:min(420px,100%);background:rgba(255,255,255,.82);border-radius:24px;padding:20px;color:#1c1917;border:1px solid rgba(255,255,255,.75);box-shadow:0 24px 60px rgba(28,25,23,.18);font-family:"SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif}
      .cdb-actions{display:flex;gap:12px;flex-wrap:wrap}.cdb-btn{flex:1;padding:12px 14px;border:0;border-radius:14px;cursor:pointer}
    `;
  }
}

async function showInterceptionModal(item, purchaseTarget) {
  if (state.modalOpen) {
    return;
  }

  state.modalOpen = true;
  state.currentItem = item;

  const root = await ensureShadowRoot();
  const overlay = document.createElement("div");
  overlay.className = "cdb-overlay";

  const modal = document.createElement("section");
  modal.className = "cdb-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "冷静仓拦截弹窗");

  const tipsHtml = REASON_TIPS.map((tip) => `<button class="cdb-reason-card" type="button">${escapeHtml(tip)}</button>`).join("");
  const imageHtml = item.image
    ? `<img class="cdb-product-image" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title || "商品图片")}">`
    : `<div class="cdb-product-image cdb-product-image-placeholder">🧊</div>`;

  modal.innerHTML = `
    <button class="cdb-close" type="button" aria-label="关闭">×</button>
    <div class="cdb-hero-badge">🧊 且慢！先把它关进冷静仓？</div>
    <h1 class="cdb-title">距离购买按钮只差一步，但这一步可以帮你省很多钱</h1>
    <p class="cdb-subtitle">给冲动留一点缓冲，把决定交给几天后的自己。</p>
    <div class="cdb-product-card">
      ${imageHtml}
      <div class="cdb-product-meta">
        <div class="cdb-platform">${escapeHtml(platformLabel(item.platform))}</div>
        <h2 class="cdb-product-title">${escapeHtml(item.title || "未命名商品")}</h2>
        <div class="cdb-product-price">${escapeHtml(item.price || "价格待确认")}</div>
        <a class="cdb-link" href="${escapeHtml(item.url || location.href)}" target="_blank" rel="noreferrer">查看商品页</a>
      </div>
    </div>
    <div class="cdb-section">
      <div class="cdb-label">冷静期</div>
      <div class="cdb-selector-group" data-role="cooldown-days">
        <button class="cdb-chip is-active" type="button" data-days="3">3 天</button>
        <button class="cdb-chip" type="button" data-days="5">5 天</button>
        <button class="cdb-chip" type="button" data-days="7">7 天</button>
      </div>
    </div>
    <div class="cdb-section">
      <div class="cdb-label">考虑一下不买理由</div>
      <div class="cdb-reason-grid">${tipsHtml}</div>
    </div>
    <div class="cdb-inline-tools">
      <button class="cdb-text-btn" type="button" data-role="mute">今天不再提醒</button>
      <span class="cdb-inline-note" data-role="site-counter">正在读取站点统计...</span>
    </div>
    <div class="cdb-actions">
      <button class="cdb-btn cdb-btn-primary" type="button" data-role="save">先冷静一下</button>
      <button class="cdb-btn cdb-btn-secondary" type="button" data-role="proceed">我确定要买</button>
    </div>
  `;

  overlay.appendChild(modal);
  root.appendChild(overlay);
  document.documentElement.style.overflow = "hidden";

  const selectedReasons = new Set();
  let selectedDays = 3;

  modal.querySelectorAll("[data-days]").forEach((chip) => {
    chip.addEventListener("click", () => {
      selectedDays = Number(chip.getAttribute("data-days")) || 3;
      modal.querySelectorAll("[data-days]").forEach((node) => node.classList.toggle("is-active", node === chip));
    });
  });

  modal.querySelectorAll(".cdb-reason-card").forEach((button) => {
    button.addEventListener("click", () => {
      const text = button.textContent?.trim();
      if (!text) {
        return;
      }
      if (selectedReasons.has(text)) {
        selectedReasons.delete(text);
        button.classList.remove("is-selected");
      } else {
        selectedReasons.add(text);
        button.classList.add("is-selected");
      }
    });
  });

  modal.querySelector("[data-role='mute']")?.addEventListener("click", async () => {
    const until = endOfTodayTimestamp();
    state.settings.todayMutedUntil = until;
    await saveSettings();
    cleanupModal();
    toast("今天不再提醒");
  });

  modal.querySelector("[data-role='save']")?.addEventListener("click", async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "SAVE_COOLING_ITEM",
        payload: buildCoolingPayload(item, selectedDays, "intercept-modal", {
          reasons: [...selectedReasons]
        })
      });
      updateCurrentItemStats(response?.stats);
      toast("已加入冷静仓，冲动已降温");
      cleanupModal();
    } catch (error) {
      console.error("[Cool-Down Box] Failed to save cooling item:", error);
      toast("保存失败，请稍后重试");
    }
  });

  modal.querySelector("[data-role='proceed']")?.addEventListener("click", async () => {
    try {
      await chrome.runtime.sendMessage({
        type: "RECORD_PROCEED_PURCHASE",
        payload: {
          url: item.url,
          host: location.hostname,
          title: item.title,
          priceValue: Number(item.priceValue || 0)
        }
      });
    } catch (error) {
      console.warn("[Cool-Down Box] Failed to record proceed action:", error);
    }

    cleanupModal();
    if (purchaseTarget instanceof HTMLElement) {
      state.sessionBypassTarget = purchaseTarget;
      purchaseTarget.click();
    }
  });

  modal.querySelector(".cdb-close")?.addEventListener("click", cleanupModal);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      cleanupModal();
    }
  });

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      cleanupModal();
    }
  };

  document.addEventListener("keydown", onKeyDown, true);
  void updateSiteCounter(modal);

  function cleanupModal() {
    if (!state.modalOpen) {
      return;
    }

    modalCleanup?.();
    modalCleanup = null;
    overlay.remove();
    document.removeEventListener("keydown", onKeyDown, true);
    document.documentElement.style.overflow = "";
    state.modalOpen = false;
    state.currentItem = null;
  }

  modalCleanup = cleanupModal;
}

function updateCurrentItemStats(_stats) {
  return undefined;
}

async function updateSiteCounter(modal) {
  const target = modal.querySelector("[data-role='site-counter']");
  if (!target) {
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: "GET_SITE_STATS",
      payload: { host: location.hostname }
    });
    const blocked = response?.siteStats?.blockedCount || 0;
    const saved = response?.siteStats?.savedCount || 0;
    target.textContent = `本站已拦截 ${blocked} 次，加入冷静仓 ${saved} 次`;
  } catch (error) {
    target.textContent = "站点统计暂时不可用";
  }
}

async function saveSettings() {
  try {
    await chrome.storage.local.set({ settings: state.settings });
    await chrome.runtime.sendMessage({
      type: "UPDATE_SETTINGS",
      payload: state.settings
    });
  } catch (error) {
    console.warn("[Cool-Down Box] Failed to persist settings:", error);
  }
}

function endOfTodayTimestamp() {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

function platformLabel(platform) {
  const labels = {
    taobao: "淘宝",
    tmall: "天猫",
    jd: "京东",
    pdd: "拼多多",
    xhs: "小红书",
    generic: "商品页"
  };
  return labels[platform] || "商品页";
}

function toast(message) {
  void ensureShadowRoot().then((root) => {
    const node = document.createElement("div");
    node.className = "cdb-toast";
    node.textContent = message;
    root.appendChild(node);
    requestAnimationFrame(() => node.classList.add("is-visible"));
    window.setTimeout(() => {
      node.classList.remove("is-visible");
      window.setTimeout(() => node.remove(), 220);
    }, 1800);
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
