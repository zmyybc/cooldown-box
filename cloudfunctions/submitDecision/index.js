const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const MILESTONES = [
  { code: 'SAVE_100', threshold: 100, title: '初出茅庐', desc: '累计省下 100 元' },
  { code: 'SAVE_500', threshold: 500, title: '小有成就', desc: '累计省下 500 元' },
  { code: 'SAVE_1000', threshold: 1000, title: '理性消费者', desc: '累计省下 1000 元' },
  { code: 'SAVE_2000', threshold: 2000, title: '火锅自由', desc: '累计省下 2000 元' },
  { code: 'SAVE_5000', threshold: 5000, title: '冲动消费终结者', desc: '累计省下 5000 元' }
]

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { success: false, message: '未获取到用户信息' }
  }

  const { itemId, decision, actualBuyPrice } = event

  if (!itemId) {
    return { success: false, message: '商品ID不能为空' }
  }

  if (!decision || !['NO_BUY', 'BUY'].includes(decision)) {
    return { success: false, message: '决策类型无效' }
  }

  const now = new Date()

  try {
    // 1. 获取商品详情并校验权限
    const itemResult = await db.collection('items').doc(itemId).get()

    if (!itemResult.data) {
      return { success: false, message: '商品不存在' }
    }

    const item = itemResult.data

    if (item._openid !== openid) {
      return { success: false, message: '无权操作此商品' }
    }

    // 2. 严格状态检查 - 只允许从 PENDING_JUDGMENT 状态进行判决
    if (item.status !== 'PENDING_JUDGMENT') {
      if (item.status === 'COOLING') {
        return { success: false, message: '冷静期尚未结束，请耐心等待' }
      }
      if (item.status === 'NO_BUY_CONFIRMED' || item.status === 'BUY_CONFIRMED') {
        return {
          success: true,
          data: {
            itemStatus: item.status,
            savedAmount: item.savedAmount || 0,
            achievementUnlocked: [],
            message: '该商品已处理过'
          }
        }
      }
      return { success: false, message: '商品状态不支持判决' }
    }

    // 3. 使用事务确保原子性
    const transaction = await db.startTransaction()

    try {
      let result = {
        itemStatus: '',
        savedAmount: 0,
        achievementUnlocked: [],
        totals: null
      }

      if (decision === 'NO_BUY') {
        // 检查是否已存在该商品的省钱记录（幂等性）
        const existingSaving = await transaction.collection('savings').where({
          _openid: openid,
          itemId: itemId,
          eventType: 'NO_BUY_SAVED'
        }).count()

        if (existingSaving.total > 0) {
          await transaction.rollback()
          return { success: false, message: '该商品已生成省钱记录' }
        }

        // 更新商品状态
        await transaction.collection('items').doc(itemId).update({
          data: {
            status: 'NO_BUY_CONFIRMED',
            decision: 'NO_BUY',
            decisionAt: now,
            savedAmount: item.price,
            updatedAt: now
          }
        })

        // 获取当前累计金额
        const savingsResult = await transaction.collection('savings').where({
          _openid: openid,
          eventType: 'NO_BUY_SAVED'
        }).get()

        const currentTotal = savingsResult.data.reduce((sum, s) => sum + s.amount, 0)
        const newTotal = currentTotal + item.price

        // 创建省钱记录
        await transaction.collection('savings').add({
          data: {
            _openid: openid,
            itemId,
            eventType: 'NO_BUY_SAVED',
            amount: item.price,
            currency: 'CNY',
            accumulatedSavedAmount: newTotal,
            createdAt: now,
            meta: {
              desireLevel: item.desireLevel,
              sourceType: item.sourceType,
              cooldownDays: item.cooldownDays,
              categoryCode: item.categoryInference?.code || 'other',
              categoryLabel: item.categoryInference?.label || '其他',
              recommendationRiskLevel: item.cooldownRecommendation?.riskLevel || '',
              recommendationAccepted: typeof item.cooldownRecommendation?.accepted === 'boolean'
                ? item.cooldownRecommendation.accepted
                : null,
              entryMethod: item.creationContext?.entryMethod || 'manual',
              autofillSource: item.creationContext?.autofillSource || '',
              timeBucket: item.creationContext?.timeBucket || '',
              dayType: item.creationContext?.dayType || '',
              linkType: item.creationContext?.linkType || '',
              sourceHost: item.creationContext?.sourceHost || ''
            }
          }
        })

        // 检查并发放新成就
        const userAchievements = await transaction.collection('savings').where({
          _openid: openid,
          eventType: 'ACHIEVEMENT_UNLOCKED'
        }).get()

        const unlockedCodes = userAchievements.data.map(a => a.achievementCode)
        const newAchievements = []

        for (const milestone of MILESTONES) {
          if (newTotal >= milestone.threshold && !unlockedCodes.includes(milestone.code)) {
            // 检查是否已经解锁过这个成就
            const existingAchievement = await transaction.collection('savings').where({
              _openid: openid,
              eventType: 'ACHIEVEMENT_UNLOCKED',
              achievementCode: milestone.code
            }).count()

            if (existingAchievement.total === 0) {
              await transaction.collection('savings').add({
                data: {
                  _openid: openid,
                  itemId,
                  eventType: 'ACHIEVEMENT_UNLOCKED',
                  amount: 0,
                  currency: 'CNY',
                  accumulatedSavedAmount: newTotal,
                  achievementCode: milestone.code,
                  achievementTitle: milestone.title,
                  achievementDesc: milestone.desc,
                  milestoneAmount: milestone.threshold,
                  createdAt: now,
                  meta: {}
                }
              })
              newAchievements.push(milestone)
            }
          }
        }

        await transaction.commit()

        result = {
          itemStatus: 'NO_BUY_CONFIRMED',
          savedAmount: item.price,
          achievementUnlocked: newAchievements,
          totals: {
            totalSavedAmount: newTotal,
            savedCount: savingsResult.data.length + 1
          }
        }

      } else {
        // 购买决策
        await transaction.collection('items').doc(itemId).update({
          data: {
            status: 'BUY_CONFIRMED',
            decision: 'BUY',
            decisionAt: now,
            actualBuyPrice: actualBuyPrice && actualBuyPrice > 0 ? actualBuyPrice : null,
            updatedAt: now
          }
        })

        await transaction.commit()

        result = {
          itemStatus: 'BUY_CONFIRMED',
          savedAmount: 0,
          achievementUnlocked: []
        }
      }

      return { success: true, data: result }

    } catch (txErr) {
      await transaction.rollback()
      console.error('事务失败:', txErr)
      return { success: false, message: '提交失败，请重试' }
    }

  } catch (err) {
    console.error('submitDecision error:', err)
    return { success: false, message: '提交决策失败' }
  }
}
