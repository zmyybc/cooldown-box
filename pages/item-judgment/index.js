const app = getApp()

Page({
  data: {
    item: null,
    loading: true,
    submitting: false,
    actualBuyPrice: ''
  },

  onLoad(options) {
    if (options.id) {
      this.loadItemDetail(options.id)
    } else {
      wx.showToast({ title: '参数错误', icon: 'none' })
      wx.navigateBack()
    }
  },

  async loadItemDetail(itemId) {
    this.setData({ loading: true })

    try {
      // 先同步过期状态
      await wx.cloud.callFunction({ name: 'syncExpiredItems' })

      const result = await wx.cloud.callFunction({
        name: 'getItemDetail',
        data: { itemId }
      })

      if (result.result.success) {
        const item = result.result.data.item

        // 检查状态
        if (item.status === 'COOLING') {
          wx.showModal({
            title: '冷静期未结束',
            content: '请耐心等待冷静期结束后再进行判决',
            showCancel: false,
            success: () => {
              wx.navigateBack()
            }
          })
          return
        }

        if (item.status === 'NO_BUY_CONFIRMED' || item.status === 'BUY_CONFIRMED') {
          wx.showModal({
            title: '已判决',
            content: '该商品已完成判决',
            showCancel: false,
            success: () => {
              wx.navigateBack()
            }
          })
          return
        }

        this.setData({
          item,
          loading: false,
          actualBuyPrice: item.price.toString()
        })
      } else {
        wx.showToast({ title: result.result.message || '加载失败', icon: 'none' })
        wx.navigateBack()
      }
    } catch (err) {
      console.error('加载详情失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
      wx.navigateBack()
    }
  },

  onActualPriceInput(e) {
    this.setData({ actualBuyPrice: e.detail.value })
  },

  async submitDecision(decision) {
    if (this.data.submitting) return

    const { item, actualBuyPrice } = this.data

    // 如果是购买决策，检查实际支付价格
    if (decision === 'BUY') {
      const price = parseFloat(actualBuyPrice)
      if (!price || price <= 0) {
        wx.showToast({ title: '请输入实际支付价格', icon: 'none' })
        return
      }
    }

    this.setData({ submitting: true })

    try {
      const result = await wx.cloud.callFunction({
        name: 'submitDecision',
        data: {
          itemId: item._id,
          decision,
          actualBuyPrice: decision === 'BUY' ? parseFloat(actualBuyPrice) : undefined
        }
      })

      if (result.result.success) {
        const data = result.result.data

        if (decision === 'NO_BUY') {
          // 不买了
          let content = `成功省下 ¥${data.savedAmount}`
          if (data.achievementUnlocked && data.achievementUnlocked.length > 0) {
            content += '\n\n解锁成就：' + data.achievementUnlocked.map(a => a.title).join('、')
          }

          wx.showModal({
            title: '恭喜！',
            content,
            showCancel: false,
            success: () => {
              wx.navigateBack()
            }
          })
        } else {
          // 购买
          wx.showToast({
            title: '已记录购买决策',
            icon: 'success',
            duration: 2000
          })
          setTimeout(() => {
            wx.navigateBack()
          }, 1500)
        }
      } else {
        wx.showToast({
          title: result.result.message || '提交失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('提交决策失败:', err)
      wx.showToast({
        title: '提交失败，请重试',
        icon: 'none'
      })
    } finally {
      this.setData({ submitting: false })
    }
  },

  onNoBuy() {
    wx.showModal({
      title: '确认放弃购买',
      content: '你真的想通了吗？这个决定将为你省下这笔钱。',
      confirmText: '确认放弃',
      confirmColor: '#07c160',
      cancelText: '再想想',
      success: (res) => {
        if (res.confirm) {
          this.submitDecision('NO_BUY')
        }
      }
    })
  },

  onBuy() {
    wx.showModal({
      title: '确认购买',
      content: '经过冷静思考，你确定还是要购买吗？',
      confirmText: '确认购买',
      confirmColor: '#fa5151',
      cancelText: '再想想',
      success: (res) => {
        if (res.confirm) {
          this.submitDecision('BUY')
        }
      }
    })
  }
})
