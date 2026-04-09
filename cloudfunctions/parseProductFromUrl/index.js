const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 商品链接解析服务
// MVP版本：支持基础链接解析，复杂场景返回基础信息让用户补充

exports.main = async (event, context) => {
  const { url, platform } = event

  if (!url) {
    return { success: false, message: '链接不能为空' }
  }

  try {
    // 解析URL获取商品信息
    const productInfo = await parseProductInfo(url, platform)

    return {
      success: true,
      data: productInfo
    }
  } catch (err) {
    console.error('parseProductFromUrl error:', err)
    return {
      success: false,
      message: '解析失败',
      fallback: true
    }
  }
}

async function parseProductInfo(url, platform) {
  const normalizedUrl = normalizeUrl(url)
  const urlObj = new URL(normalizedUrl)

  // 根据平台提取可能的商品信息
  const extractors = {
    '淘宝/天猫': extractTaobaoInfo,
    '京东': extractJDInfo,
    '拼多多': extractPDDInfo,
    '小红书': extractXiaohongshuInfo,
    '抖音电商': extractDouyinInfo,
    '苏宁': extractSuningInfo
  }

  const extractor = extractors[platform] || detectExtractorFromUrl(urlObj) || extractGenericInfo

  const extracted = await extractor(normalizedUrl, urlObj)
  const fallback = extractFallbackInfo(urlObj)

  return {
    ...extracted,
    name: extracted.name || fallback.name || '商品',
    price: extracted.price || fallback.price || null,
    itemId: extracted.itemId || fallback.itemId || null,
    needsManualInput: !(extracted.name || fallback.name) || !(extracted.price || fallback.price)
  }
}

function normalizeUrl(url) {
  const trimmed = String(url || '').trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function detectExtractorFromUrl(urlObj) {
  const host = urlObj.hostname.toLowerCase()
  if (/taobao|tmall|m\.tb\.cn|tb\.cn/.test(host)) return extractTaobaoInfo
  if (/jd\.|u\.jd\.com|3\.cn/.test(host)) return extractJDInfo
  if (/pinduoduo|yangkeduo/.test(host)) return extractPDDInfo
  if (/xiaohongshu|xhslink/.test(host)) return extractXiaohongshuInfo
  if (/douyin|iesdouyin/.test(host)) return extractDouyinInfo
  if (/suning/.test(host)) return extractSuningInfo
  return null
}

function extractFallbackInfo(urlObj) {
  const params = urlObj.searchParams
  return {
    name: firstMeaningfulValue([
      params.get('title'),
      params.get('name'),
      params.get('itemName'),
      params.get('productName'),
      params.get('goods_name'),
      params.get('goodsName'),
      params.get('skuName'),
      extractTitleFromPath(urlObj.pathname)
    ]),
    price: extractPriceFromParams(params),
    itemId: firstMeaningfulValue([
      params.get('id'),
      params.get('itemId'),
      params.get('item_id'),
      params.get('sku'),
      params.get('skuId'),
      params.get('goods_id'),
      extractIdFromPath(urlObj.pathname)
    ])
  }
}

// 淘宝/天猫解析
async function extractTaobaoInfo(url, urlObj) {
  const params = urlObj.searchParams

  // 尝试提取商品ID
  const itemId = params.get('id') ||
                 params.get('itemId') ||
                 extractIdFromPath(urlObj.pathname)

  // 提取价格（URL中有时带价格参数）
  const price = extractPriceFromParams(params)

  // 尝试提取商品名称（从URL路径或title参数）
  const name = firstMeaningfulValue([
    params.get('title'),
    params.get('tbpm'),
    params.get('item_name'),
    params.get('itemName'),
    extractTitleFromPath(urlObj.pathname),
    '淘宝商品'
  ])

  return {
    name,
    price,
    itemId,
    platform: 'taobao',
    url,
    needsManualInput: !price // 如果没有解析到价格，需要用户手动输入
  }
}

// 京东解析
async function extractJDInfo(url, urlObj) {
  const params = urlObj.searchParams

  // 京东商品ID通常在路径中 /sku/123456.html 或 /123456.html
  let itemId = null
  const skuMatch = urlObj.pathname.match(/\/sku\/(\d+)/) ||
                   urlObj.pathname.match(/\/(\d{6,12})\.html/)
  if (skuMatch) {
    itemId = skuMatch[1]
  }

  // 尝试从参数获取价格
  const price = extractPriceFromParams(params)

  return {
    name: firstMeaningfulValue([
      params.get('title'),
      params.get('name'),
      params.get('skuName'),
      extractTitleFromPath(urlObj.pathname),
      '京东商品'
    ]),
    price,
    itemId,
    platform: 'jd',
    url,
    needsManualInput: !price
  }
}

// 拼多多解析
async function extractPDDInfo(url, urlObj) {
  const params = urlObj.searchParams

  // 拼多多商品ID
  const itemId = params.get('goods_id') ||
                 params.get('id') ||
                 extractIdFromPath(urlObj.pathname)

  return {
    name: firstMeaningfulValue([
      params.get('goods_name'),
      params.get('goodsName'),
      params.get('name'),
      extractTitleFromPath(urlObj.pathname),
      '拼多多商品'
    ]),
    price: extractPriceFromParams(params),
    itemId,
    platform: 'pdd',
    url,
    needsManualInput: true
  }
}

// 小红书解析
async function extractXiaohongshuInfo(url, urlObj) {
  // 小红书链接通常需要特殊处理
  const itemId = extractIdFromPath(urlObj.pathname)

  return {
    name: firstMeaningfulValue([
      urlObj.searchParams.get('title'),
      urlObj.searchParams.get('noteTitle'),
      extractTitleFromPath(urlObj.pathname),
      '小红书商品'
    ]),
    price: extractPriceFromParams(urlObj.searchParams),
    itemId,
    platform: 'xiaohongshu',
    url,
    needsManualInput: true
  }
}

// 抖音电商解析
async function extractDouyinInfo(url, urlObj) {
  const params = urlObj.searchParams

  const itemId = params.get('item_id') ||
                 params.get('id') ||
                 extractIdFromPath(urlObj.pathname)

  return {
    name: firstMeaningfulValue([
      params.get('title'),
      params.get('name'),
      extractTitleFromPath(urlObj.pathname),
      '抖音商品'
    ]),
    price: extractPriceFromParams(params),
    itemId,
    platform: 'douyin',
    url,
    needsManualInput: true
  }
}

// 苏宁解析
async function extractSuningInfo(url, urlObj) {
  const itemId = extractIdFromPath(urlObj.pathname)

  return {
    name: firstMeaningfulValue([
      urlObj.searchParams.get('title'),
      urlObj.searchParams.get('name'),
      extractTitleFromPath(urlObj.pathname),
      '苏宁商品'
    ]),
    price: extractPriceFromParams(urlObj.searchParams),
    itemId,
    platform: 'suning',
    url,
    needsManualInput: true
  }
}

// 通用解析
async function extractGenericInfo(url, urlObj) {
  const fallback = extractFallbackInfo(urlObj)
  return {
    name: fallback.name || '商品',
    price: fallback.price,
    itemId: fallback.itemId,
    platform: 'unknown',
    url,
    needsManualInput: true
  }
}

// 从路径中提取ID
function extractIdFromPath(pathname) {
  const matches = pathname.match(/(\d{6,15})/)
  return matches ? matches[1] : null
}

function firstMeaningfulValue(values) {
  for (const rawValue of values) {
    const decoded = safeDecode(rawValue)
    if (!decoded) continue
    const cleaned = decoded.replace(/[_-]+/g, ' ').trim()
    if (cleaned.length >= 2) {
      return cleaned.substring(0, 80)
    }
  }
  return ''
}

function safeDecode(value) {
  if (!value) return ''
  try {
    return decodeURIComponent(String(value))
  } catch (err) {
    return String(value)
  }
}

function extractTitleFromPath(pathname) {
  const decoded = safeDecode(pathname)
  const segments = decoded.split('/').filter(Boolean).reverse()
  for (const segment of segments) {
    if (/^\d+(\.html)?$/i.test(segment)) continue
    if (segment.length < 4) continue
    return segment.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ').trim()
  }
  return ''
}

function extractPriceFromParams(params) {
  const keys = ['price', 'p', 'amount', 'minPrice', 'maxPrice', 'finalPrice']
  for (const key of keys) {
    const parsed = parsePrice(params.get(key))
    if (parsed) return parsed
  }

  for (const [key, value] of params.entries()) {
    if (!/price|amount|fee|cost/i.test(key)) continue
    const parsed = parsePrice(value)
    if (parsed) return parsed
  }

  return null
}

function parsePrice(value) {
  if (!value) return null
  const match = String(value).match(/(\d+(?:\.\d{1,2})?)/)
  if (!match) return null
  const parsed = parseFloat(match[1])
  if (Number.isNaN(parsed) || parsed <= 0 || parsed >= 1000000) return null
  return parsed
}
