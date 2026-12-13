// Test subprocess only. Never loaded by the renderer.
const { deserialize } = require('node:v8')
const { svg } = deserialize(require('node:fs').readFileSync(0))
if (svg.includes('id="stall"')) setTimeout(() => process.exit(3), 30000)
else process.kill(process.pid, 'SIGABRT')
