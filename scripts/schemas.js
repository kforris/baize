import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { jsonSchema, schemas } from '../src/schema.js'
const dir = new URL('../schemas/', import.meta.url)
const check = process.argv.includes('--check')
if (!check) mkdirSync(dir, { recursive: true })
for (const [name, schema] of Object.entries(schemas)) {
  const path = new URL(name + '.schema.json', dir)
  const data = JSON.stringify(jsonSchema(schema), null, 2) + '\n'
  if (check) {
    if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== data)
      throw Error('Stale ' + name + ' schema')
  } else writeFileSync(path, data)
}
