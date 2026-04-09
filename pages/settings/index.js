const app = getApp()

Page({
  data: {
    subscribeEnabled: false,
    reminderConfigured: false,
    reminderTemplateId: '',
    reminderStatusText: '正在检查提醒服务...',
    reminderStatusTone: 'neutral',
    reminderStatusMeta: '',
    reminderStatusHint: '',
    reminderProbeData: null
  },

  onLoad() {
    this.checkSubscribeStatus()
  },

  onShow() {
    this.checkSubscribeStatus()
  },

  async checkSubscribeStatus() {
    try {
      const setting = await wx.getSetting()
      const subscribeSetting = setting.subscriptionsSetting || {}
      const mainSwitch = subscribeSetting.mainSwitch
      this.setData({ subscribeEnabled: mainSwitch })
    } catch (err) {
      console.error('检查订阅状态失败:', err)
    }

    await this.checkReminderCapability()
  },

  async checkReminderCapability() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'sendExpiryReminder',
        data: { probe: true }
      })
      const configured = Boolean(result.result?.data?.configured)
      const subscribeEnabled = this.data.subscribeEnabled
      const pendingCount = Number(result.result?.data?.pendingCount || 0)
      const retryPendingCount = Number(result.result?.data?.retryPendingCount || 0)
      const configMissingCount = Number(result.result?.data?.configMissingCount || 0)
      const lastReminderAt = result.result?.data?.lastReminderAt

      const metaParts = []
      if (pendingCount > 0) metaParts.push(`待发送 ${pendingCount}`)
      if (retryPendingCount > 0) metaParts.push(`待重试 ${retryPendingCount}`)
      if (configMissingCount > 0) metaParts.push(`待配置 ${configMissingCount}`)
      if (lastReminderAt) metaParts.push(`最近处理 ${this.formatRelativeTime(lastReminderAt)}`)

      this.setData({
        reminderConfigured: configured,
        reminderTemplateId: result.result?.data?.templateId || '',
        reminderProbeData: result.result?.data || null,
        reminderStatusText: configured
          ? (subscribeEnabled ? '提醒服务已就绪，到期后可以主动通知你回来判决' : '提醒服务已就绪，还差你在微信里开启订阅')
          : '提醒服务尚未完成模板配置，当前只能记录状态，暂时无法真正推送',
        reminderStatusTone: configured ? (subscribeEnabled ? 'ready' : 'warn') : 'muted',
        reminderStatusMeta: metaParts.join(' · '),
        reminderStatusHint: configured ? '点按查看模板映射和批量诊断' : '点按查看缺失配置和 payload 预览'
      })
    } catch (err) {
      console.error('检查提醒能力失败:', err)
      this.setData({
        reminderConfigured: false,
        reminderStatusText: '提醒服务状态检查失败，请稍后再试',
        reminderStatusTone: 'warn',
        reminderStatusMeta: '',
        reminderStatusHint: '点按查看当前检查状态',
        reminderProbeData: null
      })
    }
  },

  formatRelativeTime(dateInput) {
    if (!dateInput) return ''
    const time = new Date(dateInput).getTime()
    if (!time) return ''

    const diffMs = Date.now() - time
    const diffHours = Math.floor(diffMs / (60 * 60 * 1000))

    if (diffHours < 1) return '1 小时内'
    if (diffHours < 24) return `${diffHours} 小时前`
    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays} 天前`
  },

  async requestSubscribe() {
    if (!this.data.reminderConfigured || !this.data.reminderTemplateId) {
      wx.showModal({
        title: '提醒功能尚未完整接通',
        content: '当前还没有可用的提醒模板，先把商品放进冷静仓也没问题，后续接通后就能自动提醒。',
        showCancel: false
      })
      return
    }

    try {
      const result = await wx.requestSubscribeMessage({
        tmplIds: [this.data.reminderTemplateId]
      })

      const accepted = Object.values(result).some(v => v === 'accept')

      if (accepted) {
        wx.showToast({
          title: '已开启提醒',
          icon: 'success'
        })
        this.setData({ subscribeEnabled: true })
        await this.checkReminderCapability()
      }
    } catch (err) {
      console.error('订阅失败:', err)

      if (err.errCode === 20004) {
        wx.showModal({
          title: '需要开启订阅',
          content: '去设置开启订阅消息，冷静期结束时会通知你',
          confirmText: '去设置',
          success: (res) => {
            if (res.confirm) {
              wx.openSetting()
            }
          }
        })
      } else {
        wx.showToast({
          title: '订阅失败',
          icon: 'none'
        })
      }
    }
  },

  showReminderDiagnostics() {
    const probeData = this.data.reminderProbeData

    if (!probeData) {
      wx.showModal({
        title: '提醒诊断',
        content: '暂时还没有拿到提醒服务的诊断数据，请稍后重试。',
        showCancel: false
      })
      return
    }

    const templateFields = probeData.templateFields || {}
    const payloadPreview = probeData.payloadPreview || {}
    const previewKeys = Object.keys(payloadPreview)
    const previewLines = previewKeys.length
      ? previewKeys.map(key => `${key}: ${payloadPreview[key]}`).join('\n')
      : '暂无 payload 预览'

    const content = [
      `配置状态：${probeData.configured ? '已配置' : '未配置'}`,
      `模板 ID：${probeData.templateId || '未设置'}`,
      `字段映射：标题=${templateFields.title || '-'} / 价格=${templateFields.price || '-'} / 文案=${templateFields.message || '-'}`,
      `待发送：${probeData.pendingCount || 0}  待重试：${probeData.retryPendingCount || 0}`,
      `待配置：${probeData.configMissingCount || 0}`,
      `最近处理：${probeData.lastReminderAt ? this.formatRelativeTime(probeData.lastReminderAt) : '暂无'}`,
      '',
      'payload 预览：',
      previewLines,
      '',
      probeData.configured
        ? '下一步：先跑 dryRun 小批量，再接生产调度。'
        : '下一步：先补模板 ID 和字段名，再重新 probe。'
    ].join('\n')

    wx.showModal({
      title: '提醒诊断',
      content,
      showCancel: false
    })
  },

  showAbout() {
    wx.showModal({
      title: '关于省钱任意门',
      content: '🧊 省钱任意门\n\n一款帮你控制冲动消费的小程序。\n\n核心理念：\n• 给想买的东西设置冷静期\n• 强迫自己思考是否真的需要\n• 记录省钱成就，培养理性消费习惯\n\n记住：延迟满足，往往比即时消费更有价值。',
      showCancel: false
    })
  },

  showGuide() {
    wx.showModal({
      title: '怎么玩',
      content: '📱 三步上手：\n\n1️⃣ 关进冷静仓\n把心动但犹豫的商品添加进来，设置3-7天冷静期，回答灵魂三问。\n\n2️⃣ 冷静等待\n冷静期内无法购买，给冲动降降温。\n\n3️⃣ 最终判决\n冷静期结束后，选择「不买了」或「还是要买」。\n\n💡 小技巧：\n• 购买欲越高，建议设越长的冷静期\n• 认真回答灵魂三问，能有效降低冲动\n• 看看累计省下的钱，成就感满满',
      showCancel: false
    })
  },

  showFAQ() {
    wx.showModal({
      title: '常见问题',
      content: '❓ 冷静期可以缩短吗？\n不行，这是为了让你真正冷静下来。\n\n❓ 冷静期内能查看商品吗？\n可以查看，但不能直接跳转到购买页面。\n\n❓ 省钱数据安全吗？\n所有数据都存储在微信云端，仅你本人可见。\n\n❓ 可以删除已添加的商品吗？\n目前不支持删除，让每一笔记录都见证你的成长。',
      showCancel: false
    })
  },

  contactSupport() {
    wx.showModal({
      title: '反馈建议',
      content: '感谢使用省钱任意门！\n\n如有建议或问题，欢迎随时反馈。\n\n我们会持续优化，让产品更好用。',
      confirmText: '知道了',
      showCancel: false
    })
  }
})
