import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDecipheriv, createECDH, hkdfSync, randomBytes, webcrypto } from 'node:crypto'
import { cleanSubscription, encryptPayload, newVapidKeys, vapidHeader } from '../push.ts'

test('a phone can read what the server encrypts (RFC 8291)', async () => {
  const phone = createECDH('prime256v1'); phone.generateKeys()
  const auth = randomBytes(16)
  const sub = { endpoint: 'https://web.push.apple.com/x', keys: { p256dh: phone.getPublicKey('base64url'), auth: auth.toString('base64url') } }
  assert.deepEqual(cleanSubscription(sub), sub)
  const body = Buffer.from(await encryptPayload(sub, 'הלוז עודכן'))
  const salt = body.subarray(0, 16), server = body.subarray(21, 86), cipher = body.subarray(86)
  const ikm = Buffer.from(hkdfSync('sha256', phone.computeSecret(server), auth, Buffer.concat([Buffer.from('WebPush: info\0'), phone.getPublicKey(), server]), 32))
  const d = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12)))
  d.setAuthTag(cipher.subarray(-16))
  const plain = Buffer.concat([d.update(cipher.subarray(0, -16)), d.final()])
  assert.equal(plain.subarray(0, -1).toString(), 'הלוז עודכן')
  assert.equal(plain.at(-1), 2)
})

test('the VAPID signature verifies', async () => {
  const keys = await newVapidKeys()
  const [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(await vapidHeader('https://fcm.googleapis.com/x', keys))!
  assert.equal(k, keys.publicKey)
  const [h, c, s] = t!.split('.')
  const pub = await webcrypto.subtle.importKey('raw', Buffer.from(k!, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  assert.ok(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(s!, 'base64url'), Buffer.from(`${h}.${c}`)))
  assert.equal(JSON.parse(Buffer.from(c!, 'base64url').toString()).aud, 'https://fcm.googleapis.com')
})

test('only real push services are called', () => {
  const keys = { p256dh: Buffer.alloc(65).toString('base64url'), auth: Buffer.alloc(16).toString('base64url') }
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com:8080/x', 'nope']) assert.equal(cleanSubscription({ endpoint, keys }), null)
  assert.equal(cleanSubscription(null), null)
})
