const { createGatewayServer } = require('./mobile_api/http_app')
const { createGatewayProviderFromEnv } = require('./mobile_api/provider_factory')

const PORT = Number(process.env.PORT || 8091)
const { gateway, providerInfo } = createGatewayProviderFromEnv(process.env)
gateway.getProviderInfo = () => providerInfo
const app = createGatewayServer({ gateway, port: PORT })

app.listen(() => {
  console.log(`Flutter API mock server running at http://localhost:${PORT}`)
})
