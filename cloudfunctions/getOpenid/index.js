const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

/**
 * 获取当前用户的 openid
 * 用于前端上传文件时构建隔离路径
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户信息'
    }
  }

  return {
    success: true,
    openid: openid
  }
}
