import crypto from 'node:crypto'

/** Last 10 digits of a phone number, or an empty string. */
export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length < 10) return ''
  return digits.slice(-10)
}

/**
 * Exact-value candidates for Firestore phone lookups. Existing Admin-created
 * deliveries store the operator-entered spelling, while NOMAD Auth exposes the
 * last ten digits; querying all common forms keeps both compatible without
 * treating a phone match as order ownership.
 */
export function phoneCandidates(value) {
  const ten = normalizePhone(value)
  if (!ten) return []
  return [...new Set([
    ten,
    `91${ten}`,
    `+91${ten}`,
    `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`,
  ])]
}

/** Uniform four-digit code with leading zeros preserved. */
export function newCode() {
  return String(crypto.randomInt(0, 10000)).padStart(4, '0')
}

export function hashCode(pepper, deliveryId, code, salt, version) {
  return crypto
    .createHmac('sha256', pepper)
    .update(`${deliveryId}:${code}:${salt}:${version}`)
    .digest('hex')
}

export function safeEqualHex(left, right) {
  const a = Buffer.from(String(left || ''), 'hex')
  const b = Buffer.from(String(right || ''), 'hex')
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b)
}

export function encryptCode(key, deliveryId, code, version) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`${deliveryId}:${version}`))
  const ciphertext = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()])
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  }
}

export function decryptCode(key, deliveryId, data) {
  const ciphertext = String(data.deliveryCodeCiphertext || '')
  const iv = String(data.deliveryCodeIv || '')
  const tag = String(data.deliveryCodeTag || '')
  if (!ciphertext || !iv || !tag) return ''
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(iv, 'base64'),
    )
    decipher.setAAD(Buffer.from(`${deliveryId}:${data.deliveryCodeVersion}`))
    decipher.setAuthTag(Buffer.from(tag, 'base64'))
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64')),
      decipher.final(),
    ])
    const code = plaintext.toString('utf8')
    return /^\d{4}$/.test(code) ? code : ''
  } catch {
    return ''
  }
}

/** Derive the encryption key from the server-only pepper. */
export function codeConfig(pepperValue) {
  const pepper = String(pepperValue || '')
  if (pepper.length < 32) return null
  return {
    pepper,
    key: crypto.createHash('sha256').update(pepper).digest(),
  }
}

/**
 * Delivery ownership policy.
 *
 * A delivery belongs to the signed-in buyer when the delivery record has a
 * matching customerUid, or (when no customerUid is present) the operator-entered
 * customerPhone matches the verified phone. If a canonical source document id
 * is present, the caller must also supply the matching NOMAD order document id.
 */
export function buyerOwns(data, uid, phone, orderDocId) {
  const sourceDocumentId = String(
    data.sourceDocumentId || data.nomadOrderDocId || '',
  ).trim()
  if (sourceDocumentId) {
    if (!orderDocId || sourceDocumentId !== orderDocId) return false
  }

  const customerUid = String(data.customerUid || '').trim()
  if (customerUid) return customerUid === uid
  const customerPhone = normalizePhone(data.customerPhone)
  return Boolean(customerPhone && phone && customerPhone === phone)
}
