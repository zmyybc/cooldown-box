const fs = require('fs')
const path = require('path')

function createFileStateStore(filePath) {
  const absolutePath = path.resolve(filePath)

  return {
    load() {
      try {
        if (!fs.existsSync(absolutePath)) {
          return null
        }
        return JSON.parse(fs.readFileSync(absolutePath, 'utf8'))
      } catch (error) {
        console.warn(`Failed to load mobile API state from ${absolutePath}: ${error.message}`)
        return null
      }
    },
    save(state) {
      try {
        fs.mkdirSync(path.dirname(absolutePath), { recursive: true })
        fs.writeFileSync(absolutePath, JSON.stringify(state, null, 2))
      } catch (error) {
        console.warn(`Failed to save mobile API state to ${absolutePath}: ${error.message}`)
      }
    },
    info() {
      return {
        type: 'file',
        path: absolutePath
      }
    }
  }
}

module.exports = {
  createFileStateStore
}
