// 剪贴板链接检测功能
const PLATFORM_PATTERNS = [
  { name: "淘宝", id: "taobao", regex: /(https?:\/\/[\w.-]*(?:taobao|tmall)\.[\w.-]+)/i, icon: "🍑" },
  { name: "京东", id: "jd", regex: /(https?:\/\/[\w.-]*jd\.[\w.-]+)/i, icon: "🐕" },
  { name: "拼多多", id: "pdd", regex: /(https?:\/\/[\w.-]*pinduoduo\.[\w.-]+)/i, icon: "🎁" },
  { name: "小红书", id: "xhs", regex: /(https?:\/\/[\w.-]*xiaohongshu\.[\w.-]+)/i, icon: "📕" },
  { name: "抖音", id: "douyin", regex: /(https?:\/\/[\w.-]*douyin\.[\w.-]+)/i, icon: "🎵" },
  { name: "苏宁", id: "suning", regex: /(https?:\/\/[\w.-]*suning\.[\w.-]+)/i, icon: "🏪" }
];

// 从剪贴板/输入框检测链接
async function detectFromClipboard() {
  const urlInput = document.getElementById("productUrl");
  let text = urlInput.value.trim();

  if (!text) {
    try {
      text = await navigator.clipboard.readText();
      urlInput.value = text;
    } catch (err) {
      showNotification("📋 请手动粘贴链接或授权剪贴板访问");
      urlInput.focus();
      return;
    }
  }

  const result = parseProductLink(text);
  if (result) {
    showPlatformTag(result);
    const price = extractPrice(text);
    if (price) {
      document.getElementById("itemPrice").value = price;
    }
    const name = extractProductName(text);
    if (name) {
      document.getElementById("itemName").value = name;
    }
    showNotification(`✅ 检测到${result.platform.name}链接，已自动填充`, "success");
    createParticles(window.innerWidth / 2, window.innerHeight / 2);
  } else {
    showNotification("❌ 未识别到支持的电商平台链接");
  }
}

function parseProductLink(text) {
  for (const platform of PLATFORM_PATTERNS) {
    const match = text.match(platform.regex);
    if (match) {
      return { platform, url: match[0], rawText: text };
    }
  }
  return null;
}

function showPlatformTag(result) {
  const tag = document.getElementById("platformTag");
  tag.style.display = "inline-flex";
  tag.className = `platform-tag platform-${result.platform.id}`;
  tag.innerHTML = `${result.platform.icon} ${result.platform.name}链接已识别`;
}

function extractPrice(text) {
  const patterns = [
    /[¥￥]\s*(\d{1,6}(?:\.\d{1,2})?)/,
    /(\d{1,6}(?:\.\d{1,2})?)\s*元/,
    /价格[：:]\s*(\d{1,6}(?:\.\d{1,2})?)/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const price = parseFloat(match[1]);
      if (price > 0 && price < 1000000) return price;
    }
  }
  return null;
}

function extractProductName(url) {
  try {
    const urlObj = new URL(url);
    const params = new URLSearchParams(urlObj.search);
    const name = params.get("title") || params.get("name") || params.get("itemTitle");
    if (name) {
      return decodeURIComponent(name).substring(0, 50);
    }
  } catch (e) {}
  return null;
}

// 自动检测
setTimeout(() => {
  const urlInput = document.getElementById("productUrl");
  if (urlInput) {
    urlInput.addEventListener("input", function(e) {
      const text = e.target.value;
      if (text.length > 10) {
        const result = parseProductLink(text);
        if (result) {
          showPlatformTag(result);
          const price = extractPrice(text);
          if (price && !document.getElementById("itemPrice").value) {
            document.getElementById("itemPrice").value = price;
          }
        }
      }
    });
  }
}, 1000);
