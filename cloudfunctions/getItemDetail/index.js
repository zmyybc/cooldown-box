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

  const { itemId } = event

  if (!itemId) {
    return { success: false, message: '商品ID不能为空' }
  }

  try {
    const result = await db.collection('items').doc(itemId).get()

    if (!result.data) {
      return { success: false, message: '商品不存在' }
    }

    // 权限校验
    if (result.data._openid !== openid) {
      return { success: false, message: '无权查看此商品' }
    }

    // 检查是否已删除
    if (result.data.isDeleted) {
      return { success: false, message: '商品不存在或已删除' }
    }

    return {
      success: true,
      data: {
        item: result.data
      }
    }
  } catch (err) {
    console.error('getItemDetail error:', err)
    return { success: false, message: '获取商品详情失败' }
  }
}
