const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

/**
 * 从商品截图中提取信息
 * MVP版本：返回基础结构，实际OCR识别需要接入第三方服务
 * 未来版本：可接入百度/腾讯/阿里云OCR API
 */
exports.main = async (event, context) => {
  const { fileID, type = 'product_screenshot' } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  // 参数校验
  if (!fileID) {
    return {
      success: false,
      message: '缺少图片文件ID'
    }
  }

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户信息'
    }
  }

  // 文件归属校验：确保用户只能访问自己的图片
  // 云存储路径格式应为：ocr/{openid}/{timestamp}-{filename}.jpg
  const openidPattern = fileID.includes(`/ocr/${openid}/`) || fileID.includes(`ocr/${openid}/`)
  if (!openidPattern) {
    return {
      success: false,
      message: '无权访问该图片'
    }
  }

  try {
    // 获取图片临时URL
    const tempURLResult = await cloud.getTempFileURL({
      fileList: [fileID]
    })

    if (!tempURLResult.fileList || tempURLResult.fileList.length === 0) {
      return {
        success: false,
        message: '无法获取图片URL'
      }
    }

    const tempFileURL = tempURLResult.fileList[0].tempFileURL
    const fileStatus = tempURLResult.fileList[0].status

    if (fileStatus !== 0) {
      return {
        success: false,
        message: '图片文件不存在或已过期'
      }
    }

    // TODO: 接入OCR服务进行图片识别
    // 当前MVP版本：返回部分成功状态，提示用户手动填写
    // 未来可接入：
    // - 百度AI开放平台OCR
    // - 腾讯云文字识别
    // - 阿里云文字识别
    // - 科大讯飞OCR

    // 尝试从文件名推测平台
    const platform = detectPlatformFromFileID(fileID)

    // 尝试从云存储路径提取可能的商品ID
    const itemId = extractItemIdFromFileID(fileID)

    // 返回识别结果
    // MVP版本：OCR未接入，返回 partial: true 表示图片已上传但未自动识别
    return {
      success: false,
      partial: true,
      data: {
        title: '',
        price: null,
        platform: platform,
        itemId: itemId,
        imageURL: tempFileURL
      },
      message: 'OCR 服务暂未接入，请手动填写商品信息'
    }

  } catch (err) {
    console.error('extractFromImage error:', err)
    return {
      success: false,
      message: '处理图片失败: ' + err.message
    }
  }
}

/**
 * 从文件ID推测电商平台
 * @param {string} fileID - 云存储文件ID
 * @returns {string} - 平台代码
 */
function detectPlatformFromFileID(fileID) {
  const platformPatterns = [
    { pattern: /taobao|tmall/i, platform: 'taobao' },
    { pattern: /jd|jingdong/i, platform: 'jd' },
    { pattern: /pdd|pinduoduo/i, platform: 'pdd' },
    { pattern: /xhs|xiaohongshu/i, platform: 'xiaohongshu' },
    { pattern: /douyin|dy/i, platform: 'douyin' },
    { pattern: /suning|sn/i, platform: 'suning' }
  ]

  for (const { pattern, platform } of platformPatterns) {
    if (pattern.test(fileID)) {
      return platform
    }
  }

  return 'other'
}

/**
 * 从文件ID提取可能的商品ID
 * @param {string} fileID - 云存储文件ID
 * @returns {string|null} - 商品ID或null
 */
function extractItemIdFromFileID(fileID) {
  // 尝试匹配数字ID
  const matches = fileID.match(/(\d{6,15})/)
  return matches ? matches[1] : null
}

/**
 * 解析OCR识别结果，提取商品信息
 * MVP版本：模拟解析逻辑，实际使用需接入真实OCR服务
 * @param {Array} ocrTextList - OCR识别出的文字列表 [{ text: '商品名称', location: {...} }, ...]
 * @returns {Object} - 提取的商品信息 { title, price }
 */
function parseOCRResult(ocrTextList) {
  if (!Array.isArray(ocrTextList) || ocrTextList.length === 0) {
    return { title: null, price: null }
  }

  let title = null
  let price = null

  // 1. 提取价格：查找包含 ¥ 或 ￥ 的文本，或纯数字（可能是价格）
  for (const item of ocrTextList) {
    const text = item.text || ''

    // 价格匹配模式：¥299, ￥299.00, 299元, 价格：299
    const priceMatch = text.match(/[¥￥]\s*(\d+(?:\.\d{1,2})?)/) ||
                       text.match(/(\d+(?:\.\d{1,2})?)\s*元/) ||
                       text.match(/价格[：:]\s*(\d+(?:\.\d{1,2})?)/)

    if (priceMatch && !price) {
      const priceNum = parseFloat(priceMatch[1])
      if (priceNum > 0 && priceNum < 1000000) {
        price = priceNum
      }
    }
  }

  // 2. 提取商品名称：
  // 策略：找到最长的非价格、非平台关键词的文本
  // 排除常见的非商品名词汇
  const excludeWords = ['立即购买', '加入购物车', '收藏', '分享', '店铺',
                        '客服', '购物车', '首页', '我的', '订单', '搜索',
                        '淘宝', '天猫', '京东', '拼多多', '小红书', '抖音',
                        '商品详情', '图文详情', '用户评价', '推荐', '热销',
                        '价格', '销量', '库存', '运费', '包邮', '免运费',
                        '券后价', '原价', '现价', '促销价', '活动价']

  let maxLength = 0
  for (const item of ocrTextList) {
    const text = (item.text || '').trim()

    // 排除短文本和价格文本
    if (text.length < 4 || text.length > 50) continue

    // 排除包含排除词的文本
    const hasExcludeWord = excludeWords.some(word => text.includes(word))
    if (hasExcludeWord) continue

    // 排除纯数字（可能是价格或编号）
    if (/^\d+(\.\d+)?$/.test(text)) continue

    // 选择最长的作为商品名
    if (text.length > maxLength) {
      maxLength = text.length
      title = text
    }
  }

  return { title, price }
}

/**
 * OCR服务接入指南
 *
 * 1. 百度AI OCR
 *    - 注册百度AI开放平台账号
 *    - 创建应用获取API Key和Secret Key
 *    - 调用通用文字识别API
 *    - 费用：免费额度50000次/天，超出后按量计费
 *    - 文档：https://ai.baidu.com/tech/ocr/general
 *
 * 2. 腾讯云文字识别
 *    - 开通腾讯云OCR服务
 *    - 使用通用印刷体识别API
 *    - 费用：免费额度1000次/月
 *    - 文档：https://cloud.tencent.com/product/ocr
 *
 * 3. 阿里云文字识别
 *    - 开通阿里云OCR服务
 *    - 使用通用文字识别API
 *    - 费用：免费额度20000次/月
 *    - 文档：https://www.aliyun.com/product/ocr
 *
 * 接入示例（百度云）：
 * ```javascript
 * const token = await getBaiduAccessToken(API_KEY, SECRET_KEY)
 * const ocrResult = await callBaiduOCR(tempFileURL, token)
 * // ocrResult格式: { words_result: [{ words: '商品名称' }, ...] }
 * const ocrTextList = ocrResult.words_result.map(r => ({ text: r.words }))
 * const { title, price } = parseOCRResult(ocrTextList)
 * ```
 */
