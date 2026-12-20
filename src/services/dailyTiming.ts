import type { Content } from '../../server/src/daily/model';

export function suggestedTimes(minutes: number) {
  const rest = Math.max(1, Math.floor(minutes / 6));
  return [rest, minutes - 2 * rest, rest];
}

export function redistribute(content: Content, minutes: number): Content {
  const parts = [content.opening, ...content.steps, content.closing];
  if (!Number.isInteger(minutes) || minutes < parts.length || minutes > 1440) {
    throw new RangeError('Setiap kegiatan memerlukan minimal satu menit.');
  }

  // Round cumulative boundaries so the last activity ends at the exact requested minute.
  const weights = parts.map(part => Math.max(1, part.minutes));
  const total = weights.reduce((sum, n) => sum + n, 0);
  let elapsed = 0;
  let weight = 0;
  const durations = weights.map((value, index) => {
    weight += value;
    const latest = minutes - (parts.length - index - 1);
    const end = Math.min(latest, Math.max(elapsed + 1, Math.round(weight * minutes / total)));
    const duration = end - elapsed;
    elapsed = end;
    return duration;
  });
  return {
    ...content,
    opening: { ...content.opening, minutes: durations[0] },
    steps: content.steps.map((step, i) => ({ ...step, minutes: durations[i + 1] })),
    closing: { ...content.closing, minutes: durations[durations.length - 1] },
  };
}
