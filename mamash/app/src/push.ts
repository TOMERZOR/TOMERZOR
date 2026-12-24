import type { Backend } from './api'
import { worker } from './which'

export const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const iPhone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
/** On iPhone notifications exist only in an app added to the Home Screen. */
export type Can = 'yes' | 'install' | 'no'
export const can = (): Can => ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'yes' : iPhone() && !standalone() ? 'install' : 'no')

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const same = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

export async function current() {
  if (can() !== 'yes' || Notification.permission !== 'granted') return null
  return (await (await worker())?.pushManager.getSubscription()) ?? null
}
/** This team's service worker, once it runs. (`ready` would also give another team's, while this one is on its way.) */
async function running() {
  const reg = (await worker()) ?? (await navigator.serviceWorker.register('./sw.js')), sw = reg.active ?? reg.waiting ?? reg.installing
  if (!reg.active) await new Promise<void>((done, no) => sw!.addEventListener('statechange', () => { if (reg.active) done(); else if (sw!.state === 'redundant') no(new Error('משהו השתבש. נסו שוב')) }))
  return reg
}
/** Call from a press: the phone asks for permission only then. */
export async function turnOn(api: Backend) {
  // (In Hebrew, Apple calls that screen of the settings "updates".)
  if ((await Notification.requestPermission()) !== 'granted') throw new Error(`ההתראות חסומות. אפשר לאשר אותן ${iPhone() ? 'בהגדרות האייפון, במסך "עדכונים"' : 'בהגדרות הטלפון'}, תחת ממ״ש קל`)
  const key = bytes(await api.pushKey())
  const reg = await running()
  let sub = await reg.pushManager.getSubscription()
  if (sub && !same(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await api.push('on', { subscription: sub.toJSON() })
}
export async function turnOff(api: Backend) {
  const sub = await current()
  if (!sub) return
  await api.push('off', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}
/** Keeps the server's copy right after a phone renews its subscription or a new person signs in. */
export async function renew(api: Backend) {
  const sub = await current()
  if (sub) await api.push('on', { subscription: sub.toJSON() })
}
