/** Short fitness lines for the home screen. One per day, the same all day. */
export const QUOTES = [
  'The only bad workout is the one that didn’t happen.',
  'Strength grows in the moments you think you can’t go on.',
  'It never gets easier. You just get stronger.',
  'Discipline is choosing what you want most over what you want now.',
  'Small steps, every day.',
  'Your body can stand almost anything. It’s your mind you have to convince.',
  'Motivation gets you started. Habit keeps you going.',
  'Progress, not perfection.',
  'Be stronger than your excuses.',
  'One more rep. One more day.',
  'The pain you feel today is the strength you feel tomorrow.',
  'Show up. Even when it’s cold.',
]

/** Today's quote: changes at local midnight. */
export function quoteFor(date = new Date()): string {
  const dayNumber = Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)
  return QUOTES[dayNumber % QUOTES.length]
}
