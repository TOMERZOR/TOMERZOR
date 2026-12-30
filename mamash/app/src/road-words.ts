// What the meter says for itself. Everyone in the course reads it, so it laughs at the course and at nobody in it. One
// line a day: the same for the whole team, and another one tomorrow.
import { roadOf, STRIPES, type State } from '../../shared/core.ts'

const BEFORE = ['עוד לא התחלנו, וכבר מתגעגעים הביתה.', 'הפסים מוכנים. אנחנו פחות.']
const ON_THE_WAY = [
  [
    'הפס הראשון בדרך. הוא לא ממהר.',
    'שום פס עוד לא מלא. השקיות מתחת לעיניים דווקא כן.',
    'מתקדמים לאט ובטוח. בעיקר לאט.',
    'הסוף עוד לא נראה, אבל שמענו עליו רק דברים טובים.',
    'עוד יום עבר. הרגיש כמו שלושה.',
    'הכול לפי התוכנית. התוכנית השתנתה, אבל לפיה.',
    'בינתיים הדבר היחיד שמתמלא זה הכביסה.',
  ],
  [
    'פס אחד בפנים. השניים האחרים עוד חושבים על זה.',
    'האמצע: רחוק מההתחלה, רחוק מהסוף, קרוב לחדר האוכל.',
    'מפה זה רק ירידה. ככה אמרו גם על המסע.',
    'פס אחד זה כבר לא במקרה.',
    'יותר משליש מאחורינו. הרגליים מדווחות על יותר.',
    'עייפות של סמל כבר יש. נשארו רק הפסים.',
    'מי שסופר ימים, שידע שגם הם סופרים אותנו.',
  ],
  [
    'עוד קצת. ״קצת״ ביחידות צבאיות, כן?',
    'שני פסים בפנים. השלישי כבר רואה אותנו ומעמיד פנים שלא.',
    'רואים את הסוף. הוא, כידוע, מתרחק כשהולכים אליו.',
    '״רק עוד גבעה אחת״, מהדורת הקורס.',
    'נשאר פחות ממה שעבר. בדקנו פעמיים.',
    'שני שליש סמל. לשליש האחרון יש דרישות.',
  ],
]
const NEARLY = ['אפשר להתחיל להתרגש. בשקט, ובשלשות.', 'שבוע אחרון. עכשיו לא שוברים כלום, כולל רגליים.', 'הפס האחרון כמעט יבש. לא לגעת.']
const THERE = ['שלושה פסים. מעכשיו גם העייפות בדרגת סמל.']

const pick = (list: string[], n: number) => list[((n % list.length) + list.length) % list.length]!
/** What it says on this day. */
export function quip(t: State['team'], day: string) {
  const { left, gone, part } = roadOf(t, day)
  return pick(gone < 0 ? BEFORE : left <= 0 ? THERE : left <= 7 ? NEARLY : ON_THE_WAY[Math.min(STRIPES - 1, Math.floor(part * STRIPES + 1e-9))]!, left)
}

const many = (n: number) => (n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : `${n} ימים`)
/** The days to go, to be shown as a number, and what they are. Nothing when there are too few to count. */
export function daysLeft(t: State['team'], day: string): [number, string] | null {
  const { left, gone } = roadOf(t, day)
  return gone < -2 ? [-gone, 'ימים להתחלה'] : gone >= 0 && left > 2 ? [left, 'ימים לסמל'] : null
}
/** How long there is to go, in a few words. */
export function leftIn(t: State['team'], day: string) {
  const { left, gone } = roadOf(t, day)
  return gone < 0 ? `מתחילים בעוד ${many(-gone)}` : left < 0 ? 'הקורס נגמר' : left === 0 ? 'היום האחרון' : `עוד ${many(left)}`
}
export const short = (day: string) => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}`

type Way = Pick<State, 'team' | 'road'>
/** Whether they go home this weekend, and what comes after it. Nothing when it is not known. */
export function weekend(s: Way, day: string): { home: boolean; now: string; next?: string } | null {
  const { week } = roadOf(s.team, day), weeks = (s.road?.weeks ?? []).slice(0, s.team.weeks), home = weeks[week - 1]?.home
  if (week < 1 || home === undefined) return null
  if (home) { const then = weeks[week]?.home; return { home, now: 'השבוע יוצאים', ...(then !== undefined && { next: then ? 'גם בשבוע הבא יוצאים' : 'בשבוע הבא סוגרים' }) } }
  const wait = weeks.slice(week).findIndex((w) => w.home) + 1
  return { home, now: 'השבוע סוגרים', ...(wait > 0 && { next: wait === 1 ? 'יוצאים בשבוע הבא' : wait === 2 ? 'יוצאים בעוד שבועיים' : `יוצאים בעוד ${wait} שבועות` }) }
}
