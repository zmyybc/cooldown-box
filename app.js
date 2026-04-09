App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cooldown-box-env',
        traceUser: true
      })
    }
    this.checkForUpdate()
  },

  onShow() {
    // 每次显示时检测剪贴板
    this.checkClipboard()
  },

  // 检测剪贴板内容
  async checkClipboard() {
    // 节流：避免短时间内重复检测
    const now = Date.now()
    if (this.globalData.lastClipboardCheckAt &&
        now - this.globalData.lastClipboardCheckAt < this.globalData.clipboardCheckThrottleMs) {
      return
    }
    this.globalData.lastClipboardCheckAt = now

    try {
      const { data } = await wx.getClipboardData()
      const text = typeof data === 'string' ? data.trim() : ''

      if (!text || text.length === 0) return

      // 检测是否为电商链接
      const productInfo = this.parseProductLink(text)

      if (productInfo && !this.isLinkProcessed(text)) {
        this.showInterceptionDialog(productInfo, text)
      }
    } catch (err) {
      // 剪贴板为空或无权限，静默处理
      console.log('剪贴板检测:', err.message)
    }
  },

  // 解析商品链接
  parseProductLink(text) {
    // 支持的电商平台正则
    const patterns = [
      {
        name: '淘宝/天猫',
        regex: /(https?:\/\/[\w.-]*(?:taobao|tmall)\.[\w.-]+\/[^\s]+|https?:\/\/(?:m\.tb\.cn|e\.tb\.cn|tb\.cn)\/[^\s]+)/i,
        icon: '🛒'
      },
      {
        name: '京东',
        regex: /(https?:\/\/[\w.-]*jd\.[\w.-]+\/[^\s]+|https?:\/\/(?:u\.jd\.com|3\.cn)\/[^\s]+)/i,
        icon: '📦'
      },
      {
        name: '拼多多',
        regex: /(https?:\/\/[\w.-]*pinduoduo\.[\w.-]+\/[^\s]+|https?:\/\/(?:mobile\.yangkeduo\.com|pinduoduo\.cn)\/[^\s]+)/i,
        icon: '🎁'
      },
      {
        name: '小红书',
        regex: /(https?:\/\/[\w.-]*(?:xiaohongshu|xhslink)\.[\w.-]+\/[^\s]+)/i,
        icon: '📕'
      },
      {
        name: '抖音电商',
        regex: /(https?:\/\/[\w.-]*(?:douyin|iesdouyin)\.[\w.-]+\/[^\s]+)/i,
        icon: '🎵'
      },
      {
        name: '苏宁',
        regex: /(https?:\/\/[\w.-]*suning\.[\w.-]+\/[^\s]+)/i,
        icon: '🏪'
      }
    ]

    for (const platform of patterns) {
      const match = text.match(platform.regex)
      if (match) {
        return {
          platform: platform.name,
          icon: platform.icon,
          url: match[0],
          rawText: text
        }
      }
    }

    return null
  },

  // 检查链接是否已处理过
  isLinkProcessed(url) {
    const processedLinks = wx.getStorageSync('processedLinks') || []
    const linkHash = this.simpleHash(url)
    return processedLinks.includes(linkHash)
  },

  // 标记链接为已处理
  markLinkAsProcessed(url) {
    let processedLinks = wx.getStorageSync('processedLinks') || []
    const linkHash = this.simpleHash(url)

    // 限制存储数量，保留最近50条
    if (processedLinks.length > 50) {
      processedLinks = processedLinks.slice(-30)
    }

    if (!processedLinks.includes(linkHash)) {
      processedLinks.push(linkHash)
      wx.setStorageSync('processedLinks', processedLinks)
    }
  },

  // 简单哈希函数
  simpleHash(str) {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }
    return hash.toString(16)
  },

  // 显示拦截确认弹窗
  showInterceptionDialog(productInfo, rawUrl) {
    wx.showModal({
      title: `${productInfo.icon} 检测到商品链接`,
      content: `来自${productInfo.platform}的商品\n\n是否存入冷静仓？`,
      confirmText: '存起来',
      cancelText: '忽略',
      confirmColor: '#07c160',
      success: (res) => {
        if (res.confirm) {
          // 用户选择存入
          this.saveToCooldown(productInfo)
        }
        // 无论确认还是取消，都标记为已处理
        this.markLinkAsProcessed(rawUrl)
      }
    })
  },

  // 保存到冷静仓
  async saveToCooldown(productInfo) {
    wx.showLoading({ title: '解析中...' })

    try {
      // 调用云函数解析商品详情
      const { result } = await wx.cloud.callFunction({
        name: 'parseProductFromUrl',
        data: { url: productInfo.url, platform: productInfo.platform }
      })

      wx.hideLoading()

      if (result && result.success) {
        // 解析成功，跳转到创建页面并预填充
        wx.navigateTo({
          url: `/pages/item-create/index?` +
               `name=${encodeURIComponent(result.data.name)}` +
               `&price=${result.data.price || ''}` +
               `&url=${encodeURIComponent(productInfo.url)}` +
               `&platform=${encodeURIComponent(result.data.platform || '')}` +
               `&autofillSource=url_parser` +
               `&autofillMessage=${encodeURIComponent(result.data.needsManualInput ? '已识别部分商品信息，请检查价格和名称' : '已从链接自动填充商品信息')}` +
               `&source=clipboard`
        })
      } else {
        // 解析失败，直接跳转手动填写
        wx.navigateTo({
          url: `/pages/item-create/index?` +
               `url=${encodeURIComponent(productInfo.url)}` +
               `&autofillSource=clipboard_only` +
               `&autofillMessage=${encodeURIComponent('识别到商品链接，但还需要你补充信息')}` +
               `&source=clipboard`
        })
      }
    } catch (err) {
      wx.hideLoading()
      // 出错时直接跳转手动填写
      wx.navigateTo({
        url: `/pages/item-create/index?` +
             `url=${encodeURIComponent(productInfo.url)}` +
             `&autofillSource=clipboard_only` +
             `&autofillMessage=${encodeURIComponent('识别到商品链接，但自动解析失败，请手动确认')}` +
             `&source=clipboard`
      })
    }
  },

  checkForUpdate() {
    const updateManager = wx.getUpdateManager()
    updateManager.onCheckForUpdate((res) => {
      if (res.hasUpdate) {
        updateManager.onUpdateReady(() => {
          wx.showModal({
            title: '更新提示',
            content: '新版本已经准备好，是否重启应用？',
            success: (res) => {
              if (res.confirm) {
                updateManager.applyUpdate()
              }
            }
          })
        })
      }
    })
  },

  globalData: {
    userInfo: null,
    lastClipboardCheckAt: 0,
    clipboardCheckThrottleMs: 1500
  }
})
