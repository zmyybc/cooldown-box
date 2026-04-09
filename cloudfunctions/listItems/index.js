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

  let { status, page = 1, pageSize = 20 } = event

  // 输入验证
  page = Math.max(1, parseInt(page) || 1)
  pageSize = Math.min(50, Math.max(1, parseInt(pageSize) || 20))

  try {
    let query = db.collection('items').where({
      _openid: openid,
      isDeleted: false
    })

    if (status) {
      query = query.where({ status })
    }

    // 获取总数
    const countResult = await query.count()
    const total = countResult.total

    // 获取列表，按创建时间倒序
    const listResult = await query
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()

    // 获取统计摘要
    const coolingCount = await db.collection('items').where({
      _openid: openid,
      isDeleted: false,
      status: 'COOLING'
    }).count()

    const pendingCount = await db.collection('items').where({
      _openid: openid,
      isDeleted: false,
      status: 'PENDING_JUDGMENT'
    }).count()

    return {
      success: true,
      data: {
        items: listResult.data,
        total,
        summary: {
          coolingCount: coolingCount.total,
          pendingCount: pendingCount.total
        }
      }
    }
  } catch (err) {
    console.error('listItems error:', err)
    return { success: false, message: '获取列表失败' }
  }
}
