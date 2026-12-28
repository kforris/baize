import { maintain } from '../src/workspace/maintenance.js'
try {
  console.log(JSON.stringify(maintain(...process.argv.slice(2))))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
