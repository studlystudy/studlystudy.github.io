import type { Attempt, Pool } from "./model";

export function poolTagStats(pool: Pool, attempts: Attempt[]) {
  const tags = new Map<
    string,
    {
      field: string;
      correct: number;
      attempts: number;
      seen: number;
      available: number;
    }
  >();
  function tag(field: string) {
    let row = tags.get(field);
    if (!row) {
      row = { field, correct: 0, attempts: 0, seen: 0, available: 0 };
      tags.set(field, row);
    }
    return row;
  }
  const seen = new Set<string>();
  for (const a of attempts) {
    if (a.pool !== pool.id) continue;
    seen.add(a.question);
    for (const field of a.fields) {
      const row = tag(field);
      row.attempts++;
      if (a.score === 1) row.correct++;
    }
  }
  for (const q of pool.questions)
    for (const field of q.fields) {
      const row = tag(field);
      row.available++;
      if (seen.has(q.id)) row.seen++;
    }
  return [...tags.values()].sort((a, b) => a.field.localeCompare(b.field));
}

export function sessionStats(attempts: Attempt[]) {
  const sessions = new Map<
    string,
    { id: string; start: number; credit: number; count: number }
  >();
  for (const a of attempts) {
    if (!a.sessionId) continue;
    const s = sessions.get(a.sessionId) ?? {
      id: a.sessionId,
      start: a.time,
      credit: 0,
      count: 0,
    };
    s.start = Math.min(a.time, s.start);
    s.credit += a.score;
    s.count++;
    sessions.set(s.id, s);
  }
  return [...sessions.values()].sort(
    (a, b) => a.start - b.start || a.id.localeCompare(b.id),
  );
}
