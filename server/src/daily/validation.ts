import { z } from 'zod';
import { fields, fixedOptions, keys, checkLabels, totalMinutes, type Settings } from './model';

const label = z.string().trim().min(1).max(120);
const paragraph = z.string().trim().min(1).max(700);
const points = z.array(paragraph).min(1).max(10);
const minutes = z.number().int().min(1).max(1440);
const labels = z.array(label).min(1).max(20).refine(items => new Set(items).size === items.length);
export const settingsSchema = z.strictObject({
  school: label, city: label, head: label, letterhead: z.string().trim().max(220),
  logo: z.string().max(400000).regex(/^(?:data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*)?$/),
  pillars: labels, values: labels,
});

export const headerSchema = z.strictObject({
  ...Object.fromEntries(keys(fields).map(key => [key, label])) as Record<keyof typeof fields, typeof label>,
  minutes: minutes.min(3),
});

const activity = z.strictObject({ minutes, actions: points });
const choices = z.array(label).min(1).max(20);
const contentSchema = z.strictObject({
  pillars: choices, values: choices, assessment: choices, targets: choices, methods: choices, intelligence: choices,
  equipment: points, aims: z.array(paragraph).length(3), outcomes: points,
  meaning: paragraph, questions: z.array(paragraph).length(3),
  opening: activity, steps: z.array(z.strictObject({ title: label, minutes, description: paragraph })).min(1).max(10),
  closing: activity,
  rubric: z.array(z.strictObject({
    improving: paragraph, good: paragraph, excellent: paragraph, formative: paragraph,
  })).length(3),
  reflection: z.array(paragraph).length(4), materials: points,
});

export type Content = z.infer<typeof contentSchema>;

export function validateContent(raw: unknown, settings: Settings, duration: number) {
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success || totalMinutes(parsed.data) !== duration) return null;
  const options = { ...fixedOptions, pillars: settings.pillars, values: settings.values };
  for (const key of keys(checkLabels)) {
    const selected = parsed.data[key];
    if (new Set(selected).size !== selected.length || selected.some(item => !options[key].includes(item))) return null;
  }
  return parsed.data;
}

export const contentFormat = z.toJSONSchema(contentSchema);
export const planSchema = z.strictObject({
  header: headerSchema, content: contentSchema, date: z.iso.date(),
  signature: label, city: label, head: label,
});
export type Plan = z.infer<typeof planSchema> & { labels: Pick<Settings, 'pillars' | 'values'> };
