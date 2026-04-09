const http = require('http')
const https = require('https')

function createHttpGateway(options) {
  const {
    baseUrl,
    bearerToken = '',
    extraHeaders = {},
    timeoutMs = 10000
  } = options || {}
  const normalizedBaseUrl = String(baseUrl || '').replace(/\/+$/, '')
  const normalizedBearerToken = String(bearerToken || '').trim()
  const normalizedHeaders = Object.entries(extraHeaders || {}).reduce((result, [key, value]) => {
    if (!key || value == null || value === '') {
      return result
    }
    result[key] = String(value)
    return result
  }, {})

  if (!normalizedBaseUrl) {
    throw new Error('MOBILE_API_HTTP_BASE_URL is required for http provider')
  }

  async function requestJson(method, path, body) {
    const url = new URL(`${normalizedBaseUrl}${path}`)
    const client = url.protocol === 'https:' ? https : http
    const payload = body ? JSON.stringify(body) : null

    return new Promise((resolve, reject) => {
      const req = client.request(
        url,
        {
          method,
          timeout: timeoutMs,
          headers: {
            'Content-Type': 'application/json',
            ...(normalizedBearerToken ? { Authorization: `Bearer ${normalizedBearerToken}` } : {}),
            ...normalizedHeaders,
            ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
          }
        },
        (res) => {
          let raw = ''
          res.on('data', (chunk) => {
            raw += chunk
          })
          res.on('end', () => {
            try {
              const parsed = raw ? JSON.parse(raw) : {}
              resolve({
                statusCode: res.statusCode || 500,
                body: parsed
              })
            } catch (error) {
              reject(error)
            }
          })
        }
      )

      req.on('error', reject)
      req.on('timeout', () => {
        req.destroy(new Error(`Upstream request timed out after ${timeoutMs}ms`))
      })
      if (payload) {
        req.write(payload)
      }
      req.end()
    })
  }

  async function getData(path) {
    const response = await requestJson('GET', path)
    if (!response.body?.success) {
      throw new Error(response.body?.message || `Upstream request failed: ${path}`)
    }
    return response.body.data
  }

  async function postResult(path, body) {
    const response = await requestJson('POST', path, body)
    if (!response.body?.success) {
      return {
        ok: false,
        statusCode: response.statusCode || 502,
        message: response.body?.message || `Upstream request failed: ${path}`
      }
    }
    return {
      ok: true,
      data: response.body.data
    }
  }

  return {
    async listItems() {
      return getData('/v1/items')
    },
    async getItem(itemId) {
      const data = await getData(`/v1/items/${itemId}`)
      return data.item || null
    },
    async createItem(payload) {
      return postResult('/v1/items', payload)
    },
    async submitDecision(itemId, payload) {
      return postResult(`/v1/items/${itemId}/decision`, payload)
    },
    async getSavingsSummary() {
      return getData('/v1/savings/summary')
    },
    async listSavingsEvents() {
      return getData('/v1/savings/events')
    },
    getHttpInfo() {
      return {
        type: 'http',
        baseUrl: normalizedBaseUrl,
        writable: true,
        authMode: normalizedBearerToken ? 'bearer' : 'none',
        extraHeaderCount: Object.keys(normalizedHeaders).length,
        timeoutMs
      }
    }
  }
}

module.exports = {
  createHttpGateway
}
