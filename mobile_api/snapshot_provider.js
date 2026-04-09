const path = require('path')

const { createMockGateway } = require('./mock_gateway')
const { createFileStateStore } = require('./file_state_store')

function createSnapshotGateway(snapshotFile) {
  const absolutePath = path.resolve(snapshotFile)
  const stateStore = createFileStateStore(absolutePath)
  const gateway = createMockGateway({
    stateStore: {
      load: () => stateStore.load(),
      save: () => {}
    }
  })

  return {
    ...gateway,
    createItem() {
      return {
        ok: false,
        statusCode: 501,
        message: '当前 snapshot provider 为只读模式，暂不支持创建商品'
      }
    },
    submitDecision() {
      return {
        ok: false,
        statusCode: 501,
        message: '当前 snapshot provider 为只读模式，暂不支持提交判决'
      }
    },
    getSnapshotInfo() {
      return {
        type: 'snapshot',
        path: absolutePath,
        writable: false
      }
    }
  }
}

module.exports = {
  createSnapshotGateway
}
