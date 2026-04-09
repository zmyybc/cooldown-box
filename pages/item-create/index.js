const app = getApp()

const SOUL_QUESTIONS = [
  { key: 'need_now', text: '我真的需要它吗？不是 impulse buying？' },
  { key: 'afford', text: '这笔钱花出去，会影响我的生活吗？' },
  { key: 'regret', text: '一周后我会后悔这个决定吗？' }
]

const QUESTION_QUICK_REPLIES = {
  need_now: ['不是刚需', '可以先用现有的', '只是短期上头'],
  afford: ['会影响这个月预算', '买得起但没必要', '这笔钱有更重要的用途'],
  regret: ['大概率会吃灰', '一周后可能没感觉', '先等等再说']
}

const DRAFT_STORAGE_KEY = 'itemCreateDraftV1'
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000
const MIN_QUESTION_ANSWER_LENGTH = 4

Page({
  data: {
    title: '',
    sourceType: 'manual',
    sourceUrl: '',
    price: '',
    desireLevel: 3,
    cooldownDays: 3,
    recommendedCooldownDays: 3,
    cooldownRecommendationScore: 0,
    cooldownRecommendationRiskLevel: 'low',
    cooldownRecommendationRiskLabel: '低风险',
    cooldownRecommendationText: '先给自己 3 天时间冷静一下',
    cooldownRecommendationReasons: [],
    cooldownManuallySelected: false,
    needReason: '',
    clipboardDetected: false,
    entryMethod: 'manual',
    screenshotUrl: '', // 截图临时路径
    screenshotFileID: '', // 云存储fileID
    ocrResult: null, // OCR识别结果
    autofillSource: '',
    autofillMessage: '',
    optionalExpanded: false,
    focusTarget: '',
    questions: SOUL_QUESTIONS.map(q => ({
      ...q,
      answer: '',
      quickReplies: QUESTION_QUICK_REPLIES[q.key] || [],
      hint: '可直接点下方快捷回答，或写下你的真实想法',
      hintType: 'neutral'
    })),
    sourceTypes: [
      { value: 'taobao', label: '淘宝', emoji: '🍑' },
      { value: 'jd', label: '京东', emoji: '🐕' },
      { value: 'xiaohongshu', label: '小红书', emoji: '📕' },
      { value: 'manual', label: '手动', emoji: '✏️' },
      { value: 'other', label: '其他', emoji: '🔍' }
    ],
    desireLevels: [1, 2, 3, 4, 5],
    cooldownDaysOptions: [3, 4, 5, 6, 7],
    submitting: false
  },

  onLoad(options) {
    // 优先处理从 app.js 剪贴板检测传来的参数
    if (options.source === 'clipboard') {
      this.handleClipboardOptions(options)
    } else {
      const restored = this.restoreDraft()
      if (!restored) {
        // 否则尝试读取剪贴板（原有逻辑）
        this.tryReadClipboard()
      }
    }

    this.refreshCooldownRecommendation()
  },

  onHide() {
    this.persistDraft()
  },

  onUnload() {
    this.persistDraft()
  },

  // 处理剪贴板检测传入的参数
  handleClipboardOptions(options) {
    const { name, price, url, platform, autofillSource, autofillMessage } = options

    // 自动检测平台类型
    let sourceType = 'other'
    if (platform) {
      sourceType = decodeURIComponent(platform)
    } else if (url) {
      if (/taobao|tmall/i.test(url)) {
        sourceType = 'taobao'
      } else if (/jd\.com/i.test(url)) {
        sourceType = 'jd'
      } else if (/xiaohongshu/i.test(url)) {
        sourceType = 'xiaohongshu'
      } else if (/pinduoduo/i.test(url)) {
        sourceType = 'other'
      }
    }

    this.setData({
      title: name ? decodeURIComponent(name) : '',
      price: price || '',
      sourceUrl: url ? decodeURIComponent(url) : '',
      sourceType,
      clipboardDetected: true,
      entryMethod: 'clipboard_intercept',
      autofillSource: autofillSource ? decodeURIComponent(autofillSource) : 'clipboard',
      autofillMessage: autofillMessage ? decodeURIComponent(autofillMessage) : '已自动填充，请检查后保存',
      optionalExpanded: true
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })

    // 显示提示
    wx.showToast({
      title: '已自动填充',
      icon: 'success'
    })
  },

  // 选择截图
  async chooseScreenshot() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed']
      })

      const tempFilePath = res.tempFiles[0].tempFilePath
      const size = res.tempFiles[0].size

      // 检查图片大小（限制5MB）
      if (size > 5 * 1024 * 1024) {
        wx.showToast({ title: '图片太大啦，请选小一点的', icon: 'none' })
        return
      }

      this.setData({
        screenshotUrl: tempFilePath,
        ocrResult: null
      }, () => {
        this.persistDraft()
      })

      // 开始OCR识别
      await this.performOCR(tempFilePath)

    } catch (err) {
      if (err.errMsg?.includes('cancel')) {
        // 用户取消，静默处理
        return
      }
      console.error('选择图片失败:', err)
      wx.showToast({ title: '选择图片失败', icon: 'none' })
    }
  },

  // 执行OCR识别
  async performOCR(imagePath) {
    wx.showLoading({ title: '识别中...', mask: true })

    try {
      // 方法1: 使用微信官方OCR插件（如果已配置）
      // 方法2: 上传到云存储后使用云函数识别

      // 获取用户openid用于路径隔离
      const openid = await this.getOpenid()
      const userPath = openid || `anonymous-${Date.now()}`

      // 先上传到云存储，路径包含openid以便云函数校验归属
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: `ocr/${userPath}/${Date.now()}-${Math.random().toString(36).substr(2, 6)}.jpg`,
        filePath: imagePath,
        config: { env: 'cooldown-box-env' }
      })

      this.setData({
        screenshotFileID: uploadRes.fileID
      })

      // 调用云函数进行OCR识别
      const ocrRes = await wx.cloud.callFunction({
        name: 'extractFromImage',
        data: {
          fileID: uploadRes.fileID,
          type: 'product_screenshot'
        }
      })

      wx.hideLoading()

      const result = ocrRes.result

      // 处理部分成功（OCR未接入但图片已上传）
      if (result && result.partial) {
        // OCR未自动识别，提示用户手动填写
        const { platform } = result.data || {}

        this.setData({
          sourceType: platform || 'other',
          ocrResult: { failed: true, message: result.message || 'OCR未自动识别' },
          entryMethod: 'screenshot',
          autofillSource: 'screenshot',
          autofillMessage: result.message || '截图已上传，但还需要你补充商品信息',
          optionalExpanded: true
        }, () => {
          this.refreshCooldownRecommendation()
          this.persistDraft()
        })

        wx.showToast({
          title: '未自动识别，请手动填写',
          icon: 'none',
          duration: 2000
        })
        return
      }

      if (result && result.success) {
        // 识别成功，自动填充
        const { title, price, platform } = result.data

        this.setData({
          title: title || '',
          price: price ? price.toString() : '',
          sourceType: platform || 'other',
          ocrResult: result.data,
          entryMethod: 'screenshot',
          autofillSource: 'screenshot',
          autofillMessage: title && price ? '已从截图自动识别主要信息' : '已识别部分信息，请检查后补充',
          optionalExpanded: true
          // 注意：截图导入不标记为 clipboardDetected
        }, () => {
          this.refreshCooldownRecommendation()
          this.persistDraft()
        })

        wx.showToast({
          title: title ? '识别成功' : '部分识别成功',
          icon: 'success'
        })

        // 如果识别不完整，提示用户补充
        if (!title || !price) {
          setTimeout(() => {
            wx.showModal({
              title: '📝 提示',
              content: '自动识别可能不完整，请检查并补充信息',
              showCancel: false,
              confirmText: '知道了'
            })
          }, 500)
        }
      } else {
        // 识别失败
        this.setData({
          ocrResult: { failed: true, message: result?.message || '识别失败' }
        })
        wx.showToast({ title: '识别失败，请手动填写', icon: 'none' })
      }

    } catch (err) {
      wx.hideLoading()
      console.error('OCR识别失败:', err)

      this.setData({
        ocrResult: { failed: true, message: '识别服务异常' }
      })

      wx.showToast({ title: '识别失败，请手动填写', icon: 'none' })
    }
  },

  // 移除截图
  removeScreenshot() {
    this.setData({
      screenshotUrl: '',
      screenshotFileID: '',
      ocrResult: null
    }, () => {
      this.persistDraft()
    })
  },

  // 从剪贴板粘贴（手动触发）
  pasteFromClipboard() {
    this.tryReadClipboard()
  },

  // 预览截图
  previewScreenshot() {
    const { screenshotUrl } = this.data
    if (screenshotUrl) {
      wx.previewImage({
        urls: [screenshotUrl],
        current: screenshotUrl
      })
    }
  },

  // 获取用户openid（用于云存储路径隔离）
  async getOpenid() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'getOpenid',
        data: {}
      })
      return res.result.openid
    } catch (err) {
      console.error('获取openid失败:', err)
      return null
    }
  },

  async tryReadClipboard() {
    try {
      const res = await wx.getClipboardData()
      const content = res.data

      if (content && this.detectEcommerceLink(content)) {
        wx.showModal({
          title: '📋 发现链接',
          content: '剪贴板里有商品链接，要自动填充吗？',
          confirmText: '好的',
          cancelText: '不用',
          success: (result) => {
            if (result.confirm) {
              this.parseLink(content)
            }
          }
        })
      }
    } catch (err) {
      console.log('读取剪贴板失败:', err)
    }
  },

  detectEcommerceLink(text) {
    const patterns = [
      /taobao\.com/i,
      /tmall\.com/i,
      /m\.tb\.cn/i,
      /jd\.com/i,
      /u\.jd\.com/i,
      /3\.cn/i,
      /xiaohongshu\.com/i,
      /xhslink\.com/i,
      /pinduoduo\.com/i,
      /yangkeduo\.com/i
    ]
    return patterns.some(p => p.test(text))
  },

  async parseLink(content) {
    let sourceType = 'other'

    if (/taobao\.com|tmall\.com/i.test(content)) {
      sourceType = 'taobao'
    } else if (/jd\.com/i.test(content)) {
      sourceType = 'jd'
    } else if (/xiaohongshu\.com/i.test(content)) {
      sourceType = 'xiaohongshu'
    }

    this.setData({
      sourceType,
      sourceUrl: content,
      clipboardDetected: true,
      entryMethod: 'clipboard_paste',
      autofillSource: 'clipboard',
      autofillMessage: '已从剪贴板填入链接，请继续完善商品信息',
      optionalExpanded: true
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })

    wx.showLoading({ title: '解析链接中...', mask: true })

    try {
      const result = await wx.cloud.callFunction({
        name: 'parseProductFromUrl',
        data: {
          url: content,
          platform: this.mapSourceTypeToPlatformName(sourceType)
        }
      })

      wx.hideLoading()

      if (result.result?.success) {
        const data = result.result.data
        this.setData({
          title: data.name || this.data.title,
          price: data.price ? data.price.toString() : this.data.price,
          sourceType: data.platform && data.platform !== 'unknown' ? data.platform : sourceType,
          autofillSource: 'url_parser',
          autofillMessage: data.needsManualInput ? '已识别部分商品信息，请检查后补充' : '已从链接自动填充主要信息',
          optionalExpanded: true
        }, () => {
          this.refreshCooldownRecommendation()
          this.persistDraft()
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('解析链接失败:', err)
    }

    wx.showToast({
      title: '已自动填充',
      icon: 'success'
    })
  },

  mapSourceTypeToPlatformName(sourceType) {
    const map = {
      taobao: '淘宝/天猫',
      jd: '京东',
      xiaohongshu: '小红书',
      other: ''
    }
    return map[sourceType] || ''
  },

  onTitleInput(e) {
    this.setData({
      title: e.detail.value,
      focusTarget: ''
    }, () => {
      this.persistDraft()
      this.focusNextMissingField('title')
    })
  },

  onPlatformSelect(e) {
    this.setData({
      sourceType: e.currentTarget.dataset.value
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })
  },

  onSourceUrlInput(e) {
    this.setData({
      sourceUrl: e.detail.value,
      optionalExpanded: true
    }, () => {
      this.persistDraft()
    })
  },

  onPriceInput(e) {
    this.setData({
      price: e.detail.value,
      focusTarget: ''
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
      this.focusNextMissingField('price')
    })
  },

  onDesireSelect(e) {
    this.setData({
      desireLevel: parseInt(e.currentTarget.dataset.level)
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })
  },

  onCooldownSelect(e) {
    this.setData({
      cooldownDays: parseInt(e.currentTarget.dataset.days),
      cooldownManuallySelected: true
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })
  },

  applyRecommendedCooldown() {
    this.setData({
      cooldownDays: this.data.recommendedCooldownDays,
      cooldownManuallySelected: false
    }, () => {
      this.refreshCooldownRecommendation()
      this.persistDraft()
    })
  },

  refreshCooldownRecommendation() {
    const recommendation = this.getCooldownRecommendation({
      price: this.data.price,
      desireLevel: this.data.desireLevel,
      sourceType: this.data.sourceType,
      clipboardDetected: this.data.clipboardDetected
    })

    const update = {
      recommendedCooldownDays: recommendation.days,
      cooldownRecommendationScore: recommendation.score,
      cooldownRecommendationRiskLevel: recommendation.riskLevel,
      cooldownRecommendationRiskLabel: recommendation.riskLabel,
      cooldownRecommendationText: recommendation.text,
      cooldownRecommendationReasons: recommendation.reasons
    }

    if (!this.data.cooldownManuallySelected) {
      update.cooldownDays = recommendation.days
    }

    this.setData(update, () => {
      this.persistDraft()
    })
  },

  getCooldownRecommendation({ price, desireLevel, sourceType, clipboardDetected }) {
    const numericPrice = parseFloat(price) || 0
    let score = 0
    const reasons = []

    if (numericPrice >= 2000) {
      score += 3
      reasons.push('金额已经很高')
    } else if (numericPrice >= 1000) {
      score += 2
      reasons.push('价格不低')
    } else if (numericPrice >= 300) {
      score += 1
      reasons.push('不是小额消费')
    }

    if (desireLevel >= 5) {
      score += 3
      reasons.push('心动指数很高')
    } else if (desireLevel === 4) {
      score += 2
      reasons.push('现在很容易冲动下单')
    } else if (desireLevel === 3) {
      score += 1
      reasons.push('已经开始上头了')
    }

    if (['taobao', 'xiaohongshu'].includes(sourceType)) {
      score += 1
      reasons.push('来源平台容易激发冲动购买')
    } else if (sourceType === 'jd') {
      score += 1
      reasons.push('平台购买路径很短')
    }

    if (clipboardDetected) {
      score += 1
      reasons.push('你刚刚已经进入了想下单的状态')
    }

    let days = 3
    if (score >= 6) {
      days = 7
    } else if (score >= 4) {
      days = 6
    } else if (score >= 3) {
      days = 5
    } else if (score >= 2) {
      days = 4
    }

    const topReasons = reasons.slice(0, 2)
    const reasonText = topReasons.length > 0 ? `因为${topReasons.join('，')}` : '先给自己一点冷静空间'
    let riskLevel = 'low'
    let riskLabel = '低风险'

    if (score >= 6) {
      riskLevel = 'high'
      riskLabel = '高风险'
    } else if (score >= 3) {
      riskLevel = 'medium'
      riskLabel = '中风险'
    }

    return {
      days,
      score,
      riskLevel,
      riskLabel,
      reasons: topReasons,
      text: `${riskLabel}冲动场景，建议冷静 ${days} 天，${reasonText}`
    }
  },

  onNeedReasonInput(e) {
    this.setData({
      needReason: e.detail.value,
      optionalExpanded: true,
      focusTarget: ''
    }, () => {
      this.persistDraft()
    })
  },

  onQuestionAnswer(e) {
    const { index } = e.currentTarget.dataset
    const { value } = e.detail
    const questions = this.decorateQuestions(
      this.data.questions.map((question, questionIndex) => ({
        ...question,
        answer: questionIndex === Number(index) ? value : question.answer
      }))
    )
    this.setData({
      questions,
      focusTarget: ''
    }, () => {
      this.persistDraft()
      if (value.trim().length >= MIN_QUESTION_ANSWER_LENGTH) {
        this.focusNextMissingField(`question-${index}`)
      }
    })
  },

  onQuestionQuickReply(e) {
    const { index, value } = e.currentTarget.dataset
    const questions = this.decorateQuestions(
      this.data.questions.map((question, questionIndex) => ({
        ...question,
        answer: questionIndex === Number(index) ? value : question.answer
      }))
    )
    this.setData({
      questions,
      focusTarget: ''
    }, () => {
      this.persistDraft()
      this.focusNextMissingField(`question-${index}`)
    })
  },

  toggleOptionalSection() {
    this.setData({
      optionalExpanded: !this.data.optionalExpanded
    }, () => {
      this.persistDraft()
    })
  },

  buildDraft() {
    return {
      savedAt: Date.now(),
      title: this.data.title,
      sourceType: this.data.sourceType,
      sourceUrl: this.data.sourceUrl,
      price: this.data.price,
      desireLevel: this.data.desireLevel,
      cooldownDays: this.data.cooldownDays,
      recommendedCooldownDays: this.data.recommendedCooldownDays,
      cooldownRecommendationScore: this.data.cooldownRecommendationScore,
      cooldownRecommendationRiskLevel: this.data.cooldownRecommendationRiskLevel,
      cooldownRecommendationRiskLabel: this.data.cooldownRecommendationRiskLabel,
      cooldownRecommendationText: this.data.cooldownRecommendationText,
      cooldownRecommendationReasons: this.data.cooldownRecommendationReasons,
      cooldownManuallySelected: this.data.cooldownManuallySelected,
      needReason: this.data.needReason,
      clipboardDetected: this.data.clipboardDetected,
      entryMethod: this.data.entryMethod,
      autofillSource: this.data.autofillSource,
      autofillMessage: this.data.autofillMessage,
      optionalExpanded: this.data.optionalExpanded,
      questions: this.data.questions.map(q => q.answer)
    }
  },

  persistDraft() {
    if (this.data.submitting) return

    const hasContent = Boolean(
      this.data.title.trim() ||
      this.data.price ||
      this.data.sourceUrl.trim() ||
      this.data.needReason.trim() ||
      this.data.questions.some(q => q.answer.trim())
    )

    if (!hasContent) {
      wx.removeStorageSync(DRAFT_STORAGE_KEY)
      return
    }

    wx.setStorageSync(DRAFT_STORAGE_KEY, this.buildDraft())
  },

  restoreDraft() {
    const draft = wx.getStorageSync(DRAFT_STORAGE_KEY)
    if (!draft || !draft.savedAt) return false

    if (Date.now() - draft.savedAt > DRAFT_MAX_AGE_MS) {
      wx.removeStorageSync(DRAFT_STORAGE_KEY)
      return false
    }

    const restoredQuestions = this.decorateQuestions(SOUL_QUESTIONS.map((q, index) => ({
      ...q,
      answer: Array.isArray(draft.questions) ? String(draft.questions[index] || '') : '',
      quickReplies: QUESTION_QUICK_REPLIES[q.key] || []
    })))

    this.setData({
      title: String(draft.title || ''),
      sourceType: String(draft.sourceType || 'manual'),
      sourceUrl: String(draft.sourceUrl || ''),
      price: draft.price === undefined || draft.price === null ? '' : String(draft.price),
      desireLevel: Number(draft.desireLevel || 3),
      cooldownDays: Number(draft.cooldownDays || 3),
      recommendedCooldownDays: Number(draft.recommendedCooldownDays || 3),
      cooldownRecommendationScore: Number(draft.cooldownRecommendationScore || 0),
      cooldownRecommendationRiskLevel: String(draft.cooldownRecommendationRiskLevel || 'low'),
      cooldownRecommendationRiskLabel: String(draft.cooldownRecommendationRiskLabel || '低风险'),
      cooldownRecommendationText: String(draft.cooldownRecommendationText || '先给自己 3 天时间冷静一下'),
      cooldownRecommendationReasons: Array.isArray(draft.cooldownRecommendationReasons) ? draft.cooldownRecommendationReasons : [],
      cooldownManuallySelected: Boolean(draft.cooldownManuallySelected),
      needReason: String(draft.needReason || ''),
      clipboardDetected: Boolean(draft.clipboardDetected),
      entryMethod: String(draft.entryMethod || 'manual'),
      autofillSource: String(draft.autofillSource || ''),
      autofillMessage: String(draft.autofillMessage || ''),
      optionalExpanded: Boolean(draft.optionalExpanded || draft.sourceUrl || draft.needReason),
      focusTarget: '',
      questions: restoredQuestions
    }, () => {
      this.refreshCooldownRecommendation()
    })

    wx.showToast({
      title: '已恢复上次草稿',
      icon: 'none'
    })

    return true
  },

  clearDraft() {
    wx.removeStorageSync(DRAFT_STORAGE_KEY)
  },

  decorateQuestions(questions) {
    return questions.map(question => {
      const answer = String(question.answer || '').trim()
      let hint = '可直接点下方快捷回答，或写下你的真实想法'
      let hintType = 'neutral'

      if (!answer) {
        hint = '可直接点下方快捷回答，或写下你的真实想法'
      } else if (answer.length < MIN_QUESTION_ANSWER_LENGTH) {
        hint = `建议至少写 ${MIN_QUESTION_ANSWER_LENGTH} 个字，别让自己糊弄过去`
        hintType = 'warn'
      } else {
        hint = '这条回答够具体了，会更有助于你冷静下来'
        hintType = 'success'
      }

      return {
        ...question,
        hint,
        hintType
      }
    })
  },

  setFocusTarget(focusTarget) {
    this.setData({ focusTarget }, () => {
      if (!focusTarget) return
      setTimeout(() => {
        if (this.data.focusTarget === focusTarget) {
          this.setData({ focusTarget: '' })
        }
      }, 250)
    })
  },

  focusNextMissingField(fromField = '') {
    const title = this.data.title.trim()
    const price = this.data.price
    const weakQuestionIndex = this.data.questions.findIndex(question => {
      const length = String(question.answer || '').trim().length
      return length < MIN_QUESTION_ANSWER_LENGTH
    })

    if (!title && fromField !== 'title') {
      this.setFocusTarget('title')
      return
    }

    if ((!price || parseFloat(price) <= 0) && fromField !== 'price') {
      this.setFocusTarget('price')
      return
    }

    if (weakQuestionIndex >= 0 && fromField !== `question-${weakQuestionIndex}`) {
      this.setFocusTarget(`question-${weakQuestionIndex}`)
    }
  },

  validateForm() {
    const { title, price, questions } = this.data

    if (!title.trim()) {
      wx.showToast({ title: '给商品起个名字呗', icon: 'none' })
      this.setFocusTarget('title')
      return false
    }

    if (!price || parseFloat(price) <= 0) {
      wx.showToast({ title: '价格填一下哦', icon: 'none' })
      this.setFocusTarget('price')
      return false
    }

    for (let i = 0; i < questions.length; i++) {
      const answer = questions[i].answer.trim()
      if (!answer) {
        wx.showToast({ title: `第${i + 1}个问题还没回答`, icon: 'none' })
        this.setFocusTarget(`question-${i}`)
        return false
      }

      if (answer.length < MIN_QUESTION_ANSWER_LENGTH) {
        wx.showToast({ title: `第${i + 1}个问题再多写一点`, icon: 'none' })
        this.setFocusTarget(`question-${i}`)
        return false
      }
    }

    return true
  },

  async submitForm() {
    if (!this.validateForm()) return
    if (this.data.submitting) return

    this.setData({ submitting: true })

    const {
      title,
      sourceType,
      sourceUrl,
      price,
      desireLevel,
      cooldownDays,
      recommendedCooldownDays,
      cooldownRecommendationScore,
      cooldownRecommendationRiskLevel,
      cooldownRecommendationRiskLabel,
      cooldownRecommendationText,
      cooldownRecommendationReasons,
      cooldownManuallySelected,
      needReason,
      clipboardDetected,
      entryMethod,
      autofillSource,
      questions
    } = this.data

    try {
      const result = await wx.cloud.callFunction({
        name: 'createItem',
        data: {
          title: title.trim(),
          sourceType,
          sourceUrl: sourceUrl.trim(),
          price: parseFloat(price),
          desireLevel,
          cooldownDays,
          recommendedCooldownDays,
          acceptedRecommendedCooldown: Number(cooldownDays) === Number(recommendedCooldownDays),
          cooldownRecommendationScore,
          cooldownRecommendationRiskLevel,
          cooldownRecommendationRiskLabel,
          cooldownRecommendationText,
          cooldownRecommendationReasons,
          cooldownManuallySelected,
          cooldownRecommendationVersion: 'v1',
          entryMethod,
          autofillSource,
          needReason: needReason.trim(),
          clipboardDetected,
          questionAnswers: questions.map(q => ({
            answerText: q.answer.trim()
          }))
        }
      })

      if (result.result.success) {
        this.clearDraft()
        wx.showToast({
          title: '封印成功！',
          icon: 'success',
          duration: 2000
        })

        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
      } else {
        wx.showToast({
          title: result.result.message || '创建失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('创建失败:', err)
      wx.showToast({
        title: '创建失败，请重试',
        icon: 'none'
      })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
