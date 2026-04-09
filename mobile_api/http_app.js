const http = require('http')
const { URL } = require('url')

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  })
  res.end(JSON.stringify(payload))
}

function sendSuccess(res, data) {
  sendJson(res, 200, { success: true, data })
}

function sendFailure(res, statusCode, message, errorCode) {
  const payload = { success: false, message }
  if (errorCode) {
    payload.errorCode = errorCode
  }
  sendJson(res, statusCode, payload)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', () => {
      if (!body) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(body))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function createGatewayServer({ gateway, port }) {
  const server = http.createServer(async (req, res) => {
    if (!req.url) {
      sendFailure(res, 400, 'Invalid request', 'INVALID_REQUEST')
      return
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {})
      return
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const { pathname } = url

    try {
      if (req.method === 'GET' && pathname === '/health') {
        sendSuccess(res, {
          ok: true,
          mode: 'mobile_gateway',
          provider: gateway.getProviderInfo()
        })
        return
      }

      if (req.method === 'GET' && pathname === '/v1/items') {
        sendSuccess(res, await gateway.listItems())
        return
      }

      if (req.method === 'GET' && pathname.startsWith('/v1/items/')) {
        const itemId = pathname.split('/')[3]
        const item = await gateway.getItem(itemId)
        if (!item) {
          sendFailure(res, 404, '商品不存在', 'ITEM_NOT_FOUND')
          return
        }
        sendSuccess(res, { item })
        return
      }

      if (req.method === 'POST' && pathname === '/v1/items') {
        const body = await readBody(req)
        const result = await gateway.createItem(body)
        if (!result.ok) {
          sendFailure(res, result.statusCode, result.message, 'INVALID_CREATE_PAYLOAD')
          return
        }
        sendSuccess(res, result.data)
        return
      }

      if (req.method === 'POST' && pathname.endsWith('/decision')) {
        const itemId = pathname.split('/')[3]
        const body = await readBody(req)
        const result = await gateway.submitDecision(itemId, body)
        if (!result.ok) {
          sendFailure(res, result.statusCode, result.message, 'INVALID_DECISION')
          return
        }
        sendSuccess(res, result.data)
        return
      }

      if (req.method === 'POST' && pathname === '/v1/prefill') {
        sendFailure(res, 501, 'Prefill service not yet implemented. Please configure a real URL parser or OCR provider.', 'NOT_IMPLEMENTED')
        return
      }

      if (req.method === 'GET' && pathname === '/v1/savings/summary') {
        sendSuccess(res, await gateway.getSavingsSummary())
        return
      }

      if (req.method === 'GET' && pathname === '/v1/savings/events') {
        sendSuccess(res, await gateway.listSavingsEvents())
        return
      }

      sendFailure(res, 404, 'Not Found', 'NOT_FOUND')
    } catch (error) {
      sendFailure(res, 500, error.message || 'Internal Server Error', 'INTERNAL_ERROR')
    }
  })

  return {
    server,
    listen(callback) {
      server.listen(port, callback)
    }
  }
}

module.exports = {
  createGatewayServer
}
