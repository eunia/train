/** Short, fun gym lines for the home screen. One per day, the same all day. */
export const QUOTES = [
  'In this town everyone is out partying except me.',
  '1% better every day.',
  'We can stay here or we can go up.',
  'Lock the fuck in.',
  'She’s in her strong era.',
  'Sorry, I can’t. I have plans. (Squats.)',
  'Romanticize the reps.',
  'Delulu is the solulu. Now lift.',
  'Main character energy. Heavy weights.',
  'Nobody’s coming. Go up anyway.',
  'Quiet gym. Loud results.',
  'Hot girls hit their protein.',
  'The bar doesn’t care about your feelings.',
  'Cold outside. Warm sets.',
]

/** Today's quote: changes at local midnight. */
export function quoteFor(date = new Date()): string {
  const dayNumber = Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)
  return QUOTES[dayNumber % QUOTES.length]
}
