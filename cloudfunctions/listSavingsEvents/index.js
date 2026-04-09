const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { success: false, message: '未获取到用户信息' }
  }

  let { eventType, page = 1, pageSize = 20 } = event

  // 输入验证
  page = Math.max(1, parseInt(page) || 1)
  pageSize = Math.min(50, Math.max(1, parseInt(pageSize) || 20))

  try {
    let query = db.collection('savings').where({
      _openid: openid
    })

    if (eventType) {
      query = query.where({ eventType })
    }

    const countResult = await query.count()
    const total = countResult.total

    const listResult = await query
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()

    return {
      success: true,
      data: {
        events: listResult.data,
        total
      }
    }
  } catch (err) {
    console.error('listSavingsEvents error:', err)
    return { success: false, message: '获取省钱记录失败' }
  }
}
