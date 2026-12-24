// Whose app this is. Every team has an address of its own (`mamash/3/`), and its page says the number; team 5 was here
// before there were others, and its page says nothing. The addresses are one site, and a browser keeps one memory for it:
// so what a phone keeps, where it asks and who brings it news all go by the team.
const page = document.documentElement
export const NUMBER = Number(page.dataset.team ?? 5)
export const FIRST = NUMBER === 5
/** The name something is kept under on the phone. */
export const mine = (name: string) => `mamash${FIRST ? '' : NUMBER}.${name}`
/** Until the team's own name is known. */
export const NAME = `צוות ${NUMBER}`

const HOME = new URL('./', location.href).href
/** This address's own service worker. The first team's covers the others' addresses too, and it is not theirs. */
export const worker = async () => {
  const found = await navigator.serviceWorker?.getRegistration()
  return found?.scope === HOME ? found : undefined
}

const known = new Map<string, string>()
/** One of the team's colours, for what cannot be told it in the styles. It changes only with the theme. */
export function colour(name: string) {
  const key = `${page.dataset.theme} ${name}`, value = known.get(key) ?? getComputedStyle(page).getPropertyValue(`--${name}`).trim()
  if (value) known.set(key, value)
  return value
}
