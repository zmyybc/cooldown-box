/**
 * share-parser.js
 * Core share text parser for Taobao, JD, PDD, and Xiaohongshu.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShareParser = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PLATFORM_PATTERNS = [
    { platform: 'taobao', patterns: [/taobao\.com/i, /tb\.cn/i, /淘(a|宝)/i, /手机淘宝/i] },
    { platform: 'jd', patterns: [/jd\.com/i, /3\.cn/i, /京东/i, /jingdong/i] },
    { platform: 'pdd', patterns: [/yangkeduo\.com/i, /pinduoduo/i, /pdd/i, /拼多多/i] },
    { platform: 'xiaohongshu', patterns: [/xiaohongshu\.com/i, /xhslink\.com/i, /小红书/i, /rednote/i] }
  ];

  const URL_REGEX = /https?:\/\/[^\s\u3000]+/gi;
  const SHORT_URL_REGEX = /\b(?:tb\.cn|3\.cn|xhslink\.com)\/[A-Za-z0-9/?=&._-]+\b/gi;
  const BARE_DOMAIN_REGEX = /\b(?:item\.taobao\.com\/item\.htm\?id=\d+|item\.jd\.com\/\d+\.html|mobile\.yangkeduo\.com\/goods\d*\.html\?[^\s]+|www\.xiaohongshu\.com\/explore\/[A-Za-z0-9]+)\b/gi;
  const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

  function detectPlatform(text) {
    if (!text) {
      return null;
    }

    for (const item of PLATFORM_PATTERNS) {
      if (item.patterns.some((pattern) => pattern.test(text))) {
        return item.platform;
      }
    }

    return null;
  }

  function normalizeUrl(candidate) {
    if (!candidate) {
      return null;
    }

    let url = String(candidate).trim();
    url = url.replace(/[),.;，。！？]+$/u, '');

    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }

    return url;
  }

  function extractUrls(text) {
    if (!text) {
      return [];
    }

    const found = [];
    const seen = new Set();
    const patterns = [URL_REGEX, SHORT_URL_REGEX, BARE_DOMAIN_REGEX];

    patterns.forEach((regex) => {
      const matches = text.match(regex) || [];
      matches.forEach((match) => {
        const normalized = normalizeUrl(match);
        if (normalized && !seen.has(normalized)) {
          seen.add(normalized);
          found.push(normalized);
        }
      });
    });

    return found;
  }

  function extractPrice(text) {
    if (!text) {
      return null;
    }

    const normalized = String(text).replace(/,/g, '');
    const patterns = [
      /(?:券后|到手|仅售|现价|价格|售价|只要|￥|¥)\s*([0-9]+(?:\.[0-9]{1,2})?)/gi,
      /([0-9]+(?:\.[0-9]{1,2})?)\s*元/gi
    ];

    let match = null;

    patterns.forEach((pattern) => {
      let current;
      while ((current = pattern.exec(normalized)) !== null) {
        match = current;
      }
    });

    if (!match) {
      return null;
    }

    const value = Number.parseFloat(match[1]);
    return Number.isFinite(value) ? value : null;
  }

  function cleanTitle(text) {
    if (!text) {
      return null;
    }

    const lines = String(text)
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const filtered = lines.filter((line) => {
      return !/^(https?:\/\/|tb\.cn\/|3\.cn\/|xhslink\.com\/)/i.test(line) &&
        !/(复制|打开|点击|查看详情|立即购买|长按|口令|邀请码|下单|分享自|进入)/.test(line);
    });

    const source = filtered.find((line) => /[\u4e00-\u9fa5A-Za-z0-9]/.test(line)) || lines[0] || '';
    let title = source
      .replace(/https?:\/\/[^\s]+/gi, ' ')
      .replace(/[【】\[\]「」]/g, ' ')
      .replace(/[“”"']/g, ' ')
      .replace(EMOJI_REGEX, ' ')
      .replace(/\b(淘口令|口令|京东|拼多多|小红书|手机淘宝|分享自)\b/gi, ' ')
      .replace(/^(?:商品推荐|好货|种草|笔记分享|分享给你|推荐|pick)\s*[:：-]?\s*/i, '')
      .replace(/(?:到手价|现价|仅售|券后|只要|预算)\s*[¥￥]?\s*[0-9,]+(?:\.[0-9]{1,2})?\s*元?/gi, ' ')
      .replace(/[¥￥]\s*[0-9,]+(?:\.[0-9]{1,2})?/g, ' ')
      .replace(/[0-9,]+(?:\.[0-9]{1,2})?\s*元/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    title = title.replace(/^(?:淘宝|京东|拼多多|小红书)\s*/i, '');
    title = title.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+|[^\u4e00-\u9fa5A-Za-z0-9.]+$/g, '').trim();

    return title || null;
  }

  function scoreConfidence(result) {
    let score = 0.1;

    if (result.platform) {
      score += 0.25;
    }
    if (result.url) {
      score += 0.3;
    }
    if (result.price !== null) {
      score += 0.15;
    }
    if (result.title) {
      score += result.title.length >= 6 ? 0.2 : 0.1;
    }
    if (result.errors.length > 0) {
      score -= Math.min(0.2, result.errors.length * 0.08);
    }

    return Math.max(0, Math.min(1, Number(score.toFixed(2))));
  }

  function parseShareText(input) {
    const result = {
      ok: false,
      platform: null,
      url: null,
      urls: [],
      price: null,
      title: null,
      confidence: 0,
      errors: [],
      raw: input == null ? '' : String(input)
    };

    try {
      if (input == null || String(input).trim() === '') {
        result.errors.push('Input is empty');
        result.confidence = scoreConfidence(result);
        return result;
      }

      const text = String(input).trim();
      result.platform = detectPlatform(text);
      result.urls = extractUrls(text);
      result.url = result.urls[0] || null;
      result.price = extractPrice(text);
      result.title = cleanTitle(text);

      if (!result.platform) {
        result.errors.push('Platform not detected');
      }
      if (!result.url) {
        result.errors.push('URL not found');
      }
      if (!result.title) {
        result.errors.push('Title not found');
      }

      result.confidence = scoreConfidence(result);
      result.ok = result.errors.length < 3 && !!(result.platform || result.url || result.title);
      return result;
    } catch (error) {
      result.errors.push(error && error.message ? error.message : 'Unknown parser error');
      result.confidence = scoreConfidence(result);
      return result;
    }
  }

  return {
    parseShareText,
    detectPlatform,
    extractUrls,
    extractPrice,
    cleanTitle,
    scoreConfidence
  };
});
