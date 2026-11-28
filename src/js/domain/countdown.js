/* Залишок часу до події та її стан — чисті функції */

/** Мілісекунди → { days, hours, minutes, seconds, done } */
export function timeLeft(target, now = Date.now()) {
  const left = Math.max(0, target - now);
  const s = Math.floor(left / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60,
    seconds: s % 60,
    done: left === 0
  };
}

/** Стан події: 'upcoming' — ще не почалась, 'live' — триває, 'past' — завершилась */
export function eventPhase(start, end, now = Date.now()) {
  if (now < start) return 'upcoming';
  if (now < end) return 'live';
  return 'past';
}

/** Сьогоднішня дата за київським часом у форматі 'YYYY-MM-DD' (як у data-weather) */
export function kyivDay(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date(now));
}
