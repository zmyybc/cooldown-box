const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const TEMPLATE_ID = process.env.EXPIRY_REMINDER_TEMPLATE_ID || ''
const TEMPLATE_FIELD_TITLE = process.env.EXPIRY_REMINDER_FIELD_TITLE || 'thing1'
const TEMPLATE_FIELD_PRICE = process.env.EXPIRY_REMINDER_FIELD_PRICE || 'amount2'
const TEMPLATE_FIELD_MESSAGE = process.env.EXPIRY_REMINDER_FIELD_MESSAGE || 'thing3'
const TEMPLATE_MESSAGE_TEXT = process.env.EXPIRY_REMINDER_MESSAGE_TEXT || '冷静期已结束，等你做最后决定'
const DEFAULT_BATCH_LIMIT = 20
const RETRY_BACKOFF_HOURS = [1, 6, 24, 48]

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const {
    itemId,
    batchMode = false,
    probe = false,
    dryRun = false,
    scheduled = false,
    force = false,
    limit = DEFAULT_BATCH_LIMIT
  } = event || {}

  try {
    if (probe) {
      return {
        success: true,
        data: await buildProbeData()
      }
    }

    if (scheduled) {
      const syncResult = await activateExpiredItems()
      const batchResult = await runBatch({
        templateId: TEMPLATE_ID,
        dryRun,
        force,
        limit
      })

      return {
        success: true,
        data: {
          mode: 'scheduled',
          syncResult,
          ...batchResult
        }
      }
    }

    if (batchMode) {
      return {
        success: true,
        data: await runBatch({
          templateId: TEMPLATE_ID,
          dryRun,
          force,
          limit
        })
      }
    }

    if (!openid) {
      return { success: false, message: '未授权' }
    }

    if (!itemId) {
      return { success: false, message: '商品ID不能为空' }
    }

    const item = await db.collection('items').doc(itemId).get()
    if (!item.data || item.data._openid !== openid) {
      return { success: false, message: '无权操作' }
    }

    if (item.data.status !== 'PENDING_JUDGMENT') {
      return { success: false, message: '商品状态不支持提醒' }
    }

    return {
      success: true,
      data: await processReminderItems([item.data], {
        templateId: TEMPLATE_ID,
        dryRun,
        force,
        mode: 'single'
      })
    }
  } catch (err) {
    console.error('sendExpiryReminder error:', err)
    return { success: false, message: '发送提醒失败' }
  }
}

async function buildProbeData() {
  const now = new Date()
  const pendingQuery = buildReminderQuery({ now })

  const [pendingResult, retryResult, configMissingResult, latestReminderResult] = await Promise.all([
    db.collection('items').where(pendingQuery).count(),
    db.collection('items').where({
      status: 'PENDING_JUDGMENT',
      isDeleted: false,
      subscribeTaskStatus: 'RETRY_PENDING'
    }).count(),
    db.collection('items').where({
      status: 'PENDING_JUDGMENT',
      isDeleted: false,
      subscribeTaskStatus: 'CONFIG_MISSING'
    }).count(),
    db.collection('items').where({
      isDeleted: false,
      lastReminderAt: _.exists(true)
    }).orderBy('lastReminderAt', 'desc').limit(1).get()
  ])

  const lastReminderAt = latestReminderResult.data[0]?.lastReminderAt || null
  const payloadPreview = buildReminderPayload({
    title: '示例商品',
    price: 199.9
  })

  return {
    configured: Boolean(TEMPLATE_ID),
    mode: TEMPLATE_ID ? 'live' : 'config_missing',
    templateId: TEMPLATE_ID,
    templateFields: {
      title: TEMPLATE_FIELD_TITLE,
      price: TEMPLATE_FIELD_PRICE,
      message: TEMPLATE_FIELD_MESSAGE
    },
    payloadPreview,
    schedulable: true,
    pendingCount: pendingResult.total,
    retryPendingCount: retryResult.total,
    configMissingCount: configMissingResult.total,
    lastReminderAt,
    lastCheckAt: now
  }
}

async function activateExpiredItems() {
  const now = new Date()
  const expiredItems = await db.collection('items').where({
    status: 'COOLING',
    cooldownEndAt: _.lte(now),
    isDeleted: false
  }).get()

  const updatedItemIds = []

  for (const item of expiredItems.data) {
    const updateData = {
      status: 'PENDING_JUDGMENT',
      updatedAt: now,
      expiredHandledAt: item.expiredHandledAt || now,
      reminderEligibleAt: item.reminderEligibleAt || now
    }

    if (!item.subscribeTaskStatus || item.subscribeTaskStatus === 'COOLING') {
      updateData.subscribeTaskStatus = 'PENDING'
    }

    await db.collection('items').doc(item._id).update({ data: updateData })
    updatedItemIds.push(item._id)
  }

  return {
    activatedCount: updatedItemIds.length,
    activatedItemIds: updatedItemIds
  }
}

async function runBatch({ templateId, dryRun, force, limit }) {
  const now = new Date()
  const batchLimit = sanitizeLimit(limit)
  const query = buildReminderQuery({ now, force })
  const pendingItems = await db.collection('items').where(query).limit(force ? batchLimit : Math.min(batchLimit * 3, 50)).get()
  const eligibleItems = pendingItems.data.filter(item => isReminderEligible(item, now, force)).slice(0, batchLimit)

  return processReminderItems(eligibleItems, {
    templateId,
    dryRun,
    force,
    mode: 'batch'
  })
}

function buildReminderQuery({ now, force = false }) {
  const query = {
    status: 'PENDING_JUDGMENT',
    isDeleted: false,
    subscribeTaskStatus: _.in(force ? ['PENDING', 'RETRY_PENDING', 'CONFIG_MISSING'] : ['PENDING', 'RETRY_PENDING'])
  }

  if (!force) {
    query.reminderEligibleAt = _.lte(now)
  }

  return query
}

function isReminderEligible(item, now, force) {
  if (force) return true

  const nextReminderAttemptAt = item.nextReminderAttemptAt ? new Date(item.nextReminderAttemptAt).getTime() : 0
  if (!nextReminderAttemptAt) return true
  return nextReminderAttemptAt <= now.getTime()
}

async function processReminderItems(items, { templateId, dryRun, force, mode }) {
  let sentCount = 0
  let failedCount = 0
  let skippedCount = 0
  const details = []

  for (const item of items) {
    try {
      if (!templateId) {
        skippedCount++
        details.push({ itemId: item._id, status: 'config_missing' })
        if (!dryRun) {
          await markReminderState(item, 'CONFIG_MISSING')
        }
        continue
      }

      if (dryRun) {
        skippedCount++
        details.push({
          itemId: item._id,
          status: 'dry_run',
          title: item.title,
          price: item.price
        })
        continue
      }

      await cloud.openapi.subscribeMessage.send({
        touser: item._openid,
        templateId,
        page: `pages/item-judgment/index?id=${item._id}`,
        data: buildReminderPayload(item)
      })

      sentCount++
      details.push({ itemId: item._id, status: 'sent' })
      await markReminderState(item, 'SENT')
    } catch (err) {
      console.error(`Send reminder failed for item ${item._id}:`, err)
      failedCount++
      details.push({ itemId: item._id, status: 'failed', error: err.message })
      await markReminderState(item, 'RETRY_PENDING', err.message)
    }
  }

  return {
    mode,
    force,
    dryRun,
    candidateCount: items.length,
    sentCount,
    failedCount,
    skippedCount,
    details,
    note: dryRun
      ? '本次为 dry-run，仅返回候选提醒，不实际发送'
      : (templateId ? '提醒任务已处理' : '提醒模板未配置，已记录待配置状态')
  }
}

async function markReminderState(item, status, errorMessage = '') {
  const now = new Date()
  const currentRetryCount = Number(item.reminderRetryCount || 0)
  const data = {
    subscribeTaskStatus: status,
    updatedAt: now
  }

  if (status === 'SENT') {
    data.lastReminderAt = now
    data.lastReminderError = ''
    data.nextReminderAttemptAt = null
    data.reminderRetryCount = 0
  } else if (status === 'CONFIG_MISSING') {
    data.lastReminderError = 'template_not_configured'
    data.nextReminderAttemptAt = null
  } else if (status === 'RETRY_PENDING') {
    const retryCount = currentRetryCount + 1
    data.reminderRetryCount = retryCount
    data.lastReminderError = errorMessage.substring(0, 120)
    data.nextReminderAttemptAt = new Date(now.getTime() + getRetryBackoffMs(retryCount))
  }

  await db.collection('items').doc(item._id).update({ data })
}

function getRetryBackoffMs(retryCount) {
  const hours = RETRY_BACKOFF_HOURS[Math.min(Math.max(retryCount - 1, 0), RETRY_BACKOFF_HOURS.length - 1)]
  return hours * 60 * 60 * 1000
}

function sanitizeLimit(limit) {
  const parsed = Number(limit || DEFAULT_BATCH_LIMIT)
  if (!Number.isFinite(parsed)) return DEFAULT_BATCH_LIMIT
  return Math.max(1, Math.min(50, Math.floor(parsed)))
}

function truncateField(value, maxLength) {
  return String(value || '').substring(0, maxLength)
}

function buildReminderPayload(item) {
  return {
    [TEMPLATE_FIELD_TITLE]: { value: truncateField(item.title, 20) },
    [TEMPLATE_FIELD_PRICE]: { value: Number(item.price || 0).toFixed(2) },
    [TEMPLATE_FIELD_MESSAGE]: { value: truncateField(TEMPLATE_MESSAGE_TEXT, 20) }
  }
}
