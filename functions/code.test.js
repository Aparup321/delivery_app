import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buyerOwns,
  codeConfig,
  decryptCode,
  encryptCode,
  hashCode,
  newCode,
  normalizePhone,
  phoneCandidates,
  safeEqualHex,
} from './code.js'

const PEPPER = 'test-only-pepper-0123456789abcdef'
const CONFIG = codeConfig(PEPPER)

test('code configuration requires a strong pepper', () => {
  assert.equal(codeConfig('short'), null)
  assert.ok(CONFIG)
  assert.equal(Buffer.isBuffer(CONFIG.key), true)
  assert.equal(CONFIG.key.length, 32)
})

test('four-digit codes preserve leading zeros and stay in range', () => {
  for (let i = 0; i < 500; i += 1) {
    const code = newCode()
    assert.match(code, /^\d{4}$/)
    assert.ok(Number(code) >= 0 && Number(code) <= 9999)
  }
})

test('HMAC is stable for the same salt/version and changes with either', () => {
  const a = hashCode(PEPPER, 'delivery-1', '0042', 'salt-a', 1)
  const b = hashCode(PEPPER, 'delivery-1', '0042', 'salt-a', 1)
  const c = hashCode(PEPPER, 'delivery-1', '0042', 'salt-b', 1)
  const d = hashCode(PEPPER, 'delivery-1', '0042', 'salt-a', 2)
  assert.equal(a, b)
  assert.notEqual(a, c)
  assert.notEqual(a, d)
  assert.equal(a.length, 64)
})

test('constant-time comparison accepts only equal hex digests', () => {
  const a = hashCode(PEPPER, 'delivery-1', '0042', 'salt-a', 1)
  assert.equal(safeEqualHex(a, a), true)
  assert.equal(safeEqualHex(a, '00'), false)
  assert.equal(safeEqualHex('', ''), false)
})

test('code encryption round-trips and rejects tampering', () => {
  const encrypted = encryptCode(CONFIG.key, 'delivery-1', '0042', 3)
  const data = {
    deliveryCodeCiphertext: encrypted.ciphertext,
    deliveryCodeIv: encrypted.iv,
    deliveryCodeTag: encrypted.tag,
    deliveryCodeVersion: 3,
  }
  assert.equal(decryptCode(CONFIG.key, 'delivery-1', data), '0042')
  assert.equal(decryptCode(CONFIG.key, 'delivery-2', data), '')
  assert.equal(
    decryptCode(CONFIG.key, 'delivery-1', { ...data, deliveryCodeVersion: 4 }),
    '',
  )
  assert.equal(
    decryptCode(CONFIG.key, 'delivery-1', {
      ...data,
      deliveryCodeTag: Buffer.alloc(16).toString('base64'),
    }),
    '',
  )
})

test('phone normalization keeps the last ten digits only', () => {
  assert.equal(normalizePhone('+91 98765 43210'), '9876543210')
  assert.equal(normalizePhone('9876543210'), '9876543210')
  assert.equal(normalizePhone('12345'), '')
  assert.equal(normalizePhone(''), '')
})

test('phone lookup covers stored NOMAD and Admin spelling variants', () => {
  const candidates = phoneCandidates('9876543210')
  assert.ok(candidates.includes('9876543210'))
  assert.ok(candidates.includes('919876543210'))
  assert.ok(candidates.includes('+919876543210'))
  assert.deepEqual(phoneCandidates(''), [])
})

test('buyer ownership prefers customerUid and falls back to phone', () => {
  const phone = '9876543210'
  assert.equal(buyerOwns({ customerUid: 'uid-1' }, 'uid-1', '', ''), true)
  assert.equal(buyerOwns({ customerUid: 'uid-1' }, 'uid-2', phone, ''), false)
  assert.equal(
    buyerOwns({ customerPhone: '+91 98765 43210' }, 'uid-2', phone, ''),
    true,
  )
  assert.equal(buyerOwns({ customerPhone: phone }, 'uid-2', '9999999999', ''), false)
  assert.equal(buyerOwns({}, 'uid-2', phone, ''), false)
})

test('canonical source document id must match when present', () => {
  const phone = '9876543210'
  const base = { customerPhone: phone, sourceDocumentId: 'nomad-order-1' }
  assert.equal(buyerOwns(base, 'uid-1', phone, 'nomad-order-1'), true)
  assert.equal(buyerOwns(base, 'uid-1', phone, 'nomad-order-2'), false)
  assert.equal(buyerOwns(base, 'uid-1', phone, ''), false)
  assert.equal(
    buyerOwns({ customerPhone: phone, nomadOrderDocId: 'nomad-order-3' }, 'uid-1', phone, 'nomad-order-3'),
    true,
  )
})
