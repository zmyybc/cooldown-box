const { createMockGateway } = require('./mock_gateway')
const { createFileStateStore } = require('./file_state_store')
const { createHttpGateway } = require('./http_provider')
const { createSnapshotGateway } = require('./snapshot_provider')

function createGatewayProviderFromEnv(env = process.env) {
  const driver = String(env.MOBILE_API_DRIVER || 'mock').trim().toLowerCase()
  const stateFile = String(env.MOBILE_API_STATE_FILE || '').trim()
  const httpBaseUrl = String(env.MOBILE_API_HTTP_BASE_URL || '').trim()
  const httpBearerToken = String(env.MOBILE_API_HTTP_AUTH_BEARER || '').trim()
  const httpTimeoutMs = Number(env.MOBILE_API_HTTP_TIMEOUT_MS || 10000)
  const httpExtraHeaders = parseExtraHeaders(env.MOBILE_API_HTTP_EXTRA_HEADERS || '')
  const snapshotFile = String(
    env.MOBILE_API_SNAPSHOT_FILE || 'mobile_api/snapshots/demo_state.json'
  ).trim()

  if (driver === 'mock') {
    const stateStore = stateFile ? createFileStateStore(stateFile) : null
    const gateway = createMockGateway({ stateStore })

    return {
      gateway,
      providerInfo: {
        driver,
        persistence: stateStore?.info?.() || { type: 'memory' }
      }
    }
  }

  if (driver === 'snapshot') {
    const gateway = createSnapshotGateway(snapshotFile)
    return {
      gateway,
      providerInfo: {
        driver,
        persistence: gateway.getSnapshotInfo()
      }
    }
  }

  if (driver === 'http') {
    const gateway = createHttpGateway({
      baseUrl: httpBaseUrl,
      bearerToken: httpBearerToken,
      extraHeaders: httpExtraHeaders,
      timeoutMs: Number.isFinite(httpTimeoutMs) && httpTimeoutMs > 0 ? httpTimeoutMs : 10000
    })
    return {
      gateway,
      providerInfo: {
        driver,
        persistence: gateway.getHttpInfo()
      }
    }
  }

  throw new Error(`Unsupported MOBILE_API_DRIVER: ${driver}`)
}

function parseExtraHeaders(rawValue) {
  if (!rawValue) {
    return {}
  }

  try {
    const parsed = JSON.parse(rawValue)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed
  } catch (error) {
    console.warn(`Failed to parse MOBILE_API_HTTP_EXTRA_HEADERS: ${error.message}`)
    return {}
  }
}

module.exports = {
  createGatewayProviderFromEnv
}
