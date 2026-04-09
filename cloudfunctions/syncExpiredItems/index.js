const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const now = new Date()

  try {
    let query = {
      status: 'COOLING',
      cooldownEndAt: _.lte(now),
      isDeleted: false
    }

    // 如果指定了openid（前端调用），只处理该用户的数据
    if (openid) {
      query._openid = openid
    }

    // 查找已过期但状态仍为COOLING的商品
    const expiredItems = await db.collection('items').where(query).get()

    if (expiredItems.data.length === 0) {
      return {
        success: true,
        data: {
          updatedCount: 0,
          updatedItemIds: [],
          serverTime: now
        }
      }
    }

    const updatedItemIds = []

    // 批量更新状态
    for (const item of expiredItems.data) {
      const updateData = {
        status: 'PENDING_JUDGMENT',
        updatedAt: now,
        expiredHandledAt: now,
        reminderEligibleAt: now
      }

      // 初始化订阅提醒状态（如果用户开启了提醒功能）
      if (!item.subscribeTaskStatus || item.subscribeTaskStatus === 'COOLING') {
        updateData.subscribeTaskStatus = 'PENDING'
      }

      await db.collection('items').doc(item._id).update({
        data: updateData
      })

      updatedItemIds.push(item._id)
    }

    return {
      success: true,
      data: {
        updatedCount: updatedItemIds.length,
        updatedItemIds,
        serverTime: now
      }
    }
  } catch (err) {
    console.error('syncExpiredItems error:', err)
    return { success: false, message: '同步过期商品失败' }
  }
}
