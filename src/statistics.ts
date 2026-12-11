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

export function exportAttempts(pools: Pool[], attempts: Attempt[]) {
  const library = new Map(pools.map(pool => [pool.id, {
    name: pool.name,
    questions: new Map(pool.questions.map(q => [q.id, q])),
  }]));
  return {
    version: 1,
    attempts: [...attempts].sort((a, b) => a.time - b.time).map(a => {
      const pool = library.get(a.pool);
      const question = a.questionSnapshot ?? pool?.questions.get(a.question);
      return {
        attemptId: a.id,
        sessionId: a.sessionId ?? null,
        answeredAt: new Date(a.time).toISOString(),
        poolId: a.pool,
        poolName: pool?.name ?? null,
        questionId: a.question,
        fields: a.fields,
        score: a.score,
        responseStatus: a.unknown ? "dontKnow" : a.response ? "answered" : "notRecorded",
        response: a.unknown ? [] : a.response ?? null,
        questionSource: a.questionSnapshot ? "atSubmission" : question ? "currentPool" : "unavailable",
        question: question ?? null,
      };
    }),
  };
}
