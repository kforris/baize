import {
  createHash,
  createCipheriv,
  createDecipheriv,
  scryptSync,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  verify,
  diffieHellman,
  hkdfSync
} from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { writeFileSync, readFileSync } from 'node:fs'
import { personal, pub } from './schema.js'

const b64 = (bytes) => bytes.toString('base64url')
const bytes = (encoded) => Buffer.from(encoded, 'base64url')
export const nonce = () => randomBytes(32).toString('hex')
export const sha256 = (data) => createHash('sha256').update(data).digest('hex')
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(value[k]))
        .join(',') +
      '}'
    )
  if (value === undefined || (typeof value === 'number' && !Number.isSafeInteger(value)))
    throw Error('Non-canonical value')
  return JSON.stringify(value)
}
export const hash = (value) => sha256(canonical(value))
export function merkle(leaves) {
  if (!leaves.length) throw Error('Empty log')
  let layer = leaves.map((x) => sha256('baize/leaf/' + x))
  while (layer.length > 1) {
    const next = []
    for (let i = 0; i < layer.length; i += 2)
      next.push(layer[i + 1] ? sha256('baize/node/' + layer[i] + layer[i + 1]) : layer[i])
    layer = next
  }
  return layer[0]
}

const exportKey = (key) => b64(key.export({ type: 'spki', format: 'der' }))
function publicKey(encoded, kind = 'ed25519') {
  const key = createPublicKey({ key: bytes(pub.parse(encoded)), format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== kind || exportKey(key) !== encoded)
    throw Error('Invalid public key')
  return key
}
export function checkKey(encoded) {
  publicKey(encoded)
}
const message = (domain, body) => Buffer.from('baize/1/' + domain + '\n' + canonical(body))
export function verifyObject(domain, body, signature) {
  if (
    b64(bytes(signature)) !== signature ||
    !verify(null, message(domain, body), publicKey(body.key), bytes(signature))
  )
    throw Error('Invalid signature')
}
export function signObject(signer, domain, body) {
  if (signer.key !== body.key) throw Error('Wrong signer')
  const signature = b64(Buffer.from(signer.sign(message(domain, body))))
  verifyObject(domain, body, signature)
  return signature
}
function software(privateKey, profile) {
  return {
    key: exportKey(createPublicKey(privateKey)),
    profile: personal.parse(profile),
    sign: (data) => sign(null, data, privateKey)
  }
}
export function identity(profile) {
  return software(generateKeyPairSync('ed25519').privateKey, profile)
}

// Synchronous Ed25519 signer. PIN entry belongs to the physical reader.
export function tokenSigner({ key, profile, program, modulePath, objectId }) {
  checkKey(key)
  if (!isAbsolute(program) || !isAbsolute(modulePath) || !/^(?:[0-9a-fA-F]{2})+$/.test(objectId))
    throw Error('Invalid token configuration')
  let closed = false
  return {
    key,
    profile: personal.parse(profile),
    close() {
      closed = true
    },
    sign(data) {
      if (closed) throw Error('Signer closed')
      const result = spawnSync(
        program,
        ['--module', modulePath, '--login', '--sign', '--mechanism', 'EDDSA', '--id', objectId],
        {
          input: data,
          timeout: 30000,
          windowsHide: true,
          maxBuffer: 8192,
          env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot }
        }
      )
      if (result.status !== 0 || result.stdout.length !== 64)
        throw Error('Token unavailable or signature denied')
      return result.stdout
    }
  }
}

function seal(key, plaintext, aad) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(aad))
  const data = Buffer.concat([cipher.update(plaintext), cipher.final()])
  return { iv: b64(iv), data: b64(data), tag: b64(cipher.getAuthTag()) }
}
function open(key, box, aad) {
  if (bytes(box.iv).length !== 12 || bytes(box.tag).length !== 16) throw Error('Invalid envelope')
  const cipher = createDecipheriv('aes-256-gcm', key, bytes(box.iv), { authTagLength: 16 })
  cipher.setAAD(Buffer.from(aad))
  cipher.setAuthTag(bytes(box.tag))
  return Buffer.concat([cipher.update(bytes(box.data)), cipher.final()])
}
function derive(password, salt) {
  if (typeof password !== 'string' || password.length < 16)
    throw Error('Use a private passphrase of at least 16 characters')
  return scryptSync(password, salt, 32, { N: 65536, r: 8, p: 1, maxmem: 128 * 1024 * 1024 })
}
export function createVault(file, password, profile) {
  const { privateKey } = generateKeyPairSync('ed25519')
  const signer = software(privateKey, profile)
  const data = JSON.stringify({
    key: b64(privateKey.export({ type: 'pkcs8', format: 'der' })),
    profile: signer.profile
  })
  const salt = randomBytes(16)
  const box = seal(derive(password, salt), data, 'baize/vault/1')
  writeFileSync(file, JSON.stringify({ v: 1, salt: b64(salt), ...box }), {
    flag: 'wx',
    mode: 0o600
  })
  return signer.key
}
export function unlock(file, password) {
  const box = JSON.parse(readFileSync(file, 'utf8'))
  if (box.v !== 1) throw Error('Unsupported vault')
  const record = JSON.parse(
    open(derive(password, bytes(box.salt)), box, 'baize/vault/1').toString()
  )
  return software(
    createPrivateKey({ key: bytes(record.key), format: 'der', type: 'pkcs8' }),
    record.profile
  )
}

// Optional off-board exchange. Verify recipient keys out of band.
// The box authenticates ciphertext, not the sender. Sign the digest separately.
export function mailbox() {
  const { publicKey: key, privateKey } = generateKeyPairSync('x25519')
  return {
    key: exportKey(key),
    decrypt(envelope, context) {
      const secret = boxKey(privateKey, envelope.ephemeral, context)
      return open(secret, envelope, context)
    }
  }
}
function boxKey(privateKey, peer, context) {
  if (typeof context !== 'string' || !context.length) throw Error('Missing exchange context')
  const secret = diffieHellman({ privateKey, publicKey: publicKey(peer, 'x25519') })
  return hkdfSync('sha256', secret, Buffer.alloc(0), Buffer.from('baize/box/1/' + context), 32)
}
export function encryptFor(recipient, data, context) {
  const { publicKey: key, privateKey } = generateKeyPairSync('x25519')
  return {
    ephemeral: exportKey(key),
    ...seal(boxKey(privateKey, recipient, context), data, context)
  }
}
