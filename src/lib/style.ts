import type { UsedSentence } from '../types';
import { LENGTHS } from '../data/defaults';

export interface StyleProfile {
  samples: number;
  avgSentences: number;
  avgWords: number;
  openings: string[];
  closings: string[];
  tone: string;
  length: string;
  dearRatio: number;
}

const sentences = (t: string) => t.split(/(?<=[.!?。])\s*/).map((s) => s.trim()).filter(Boolean);

const top = (values: string[], n: number) => {
  const count = new Map<string, number>();
  values.filter(Boolean).forEach((v) => count.set(v, (count.get(v) ?? 0) + 1));
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
};

export function buildStyleProfile(used: UsedSentence[]): StyleProfile | null {
  if (!used.length) return null;
  const lists = used.map((u) => sentences(u.text));
  const lengthKey = top(used.map((u) => u.length), 1)[0];
  return {
    samples: used.length,
    avgSentences: Math.round((lists.reduce((s, l) => s + l.length, 0) / used.length) * 10) / 10,
    avgWords: Math.round(used.reduce((s, u) => s + u.text.split(/\s+/).length, 0) / used.length),
    openings: top(used.map((u) => u.text.split(/\s+/).slice(0, 4).join(' ')), 3),
    closings: top(lists.map((l) => (l.length > 1 ? l[l.length - 1] : '')), 2),
    tone: top(used.map((u) => u.tone), 1)[0] ?? '',
    length: LENGTHS.find((l) => l.key === lengthKey)?.label ?? '',
    dearRatio: Math.round((used.filter((u) => /^dear valued customer/i.test(u.text)).length / used.length) * 100),
  };
}
