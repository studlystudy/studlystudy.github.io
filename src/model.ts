import { z } from "zod";
const label = z.string().trim().min(1);
const unique = (values: string[]) => new Set(values).size === values.length;
const numeric = z.number().finite();
const axes = { title: label, xLabel: label, yLabel: label };
const fiveNumberSummary = z
  .object({
    x: label,
    min: numeric,
    q1: numeric,
    median: numeric,
    q3: numeric,
    max: numeric,
  })
  .refine(
    (p) =>
      p.min <= p.q1 && p.q1 <= p.median && p.median <= p.q3 && p.q3 <= p.max,
    "Expected min ≤ Q1 ≤ median ≤ Q3 ≤ max",
  );
export const chartSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("normal"),
    title: label,
    xLabel: label,
    mean: numeric,
    standardDeviation: numeric.positive(),
    shade: z
      .object({ from: numeric.optional(), to: numeric.optional() })
      .refine(
        (s) =>
          (s.from !== undefined || s.to !== undefined) &&
          (s.from === undefined || s.to === undefined || s.from < s.to),
        "Supply an ordered interval or one tail boundary",
      )
      .optional(),
  }),
  z.object({
    ...axes,
    type: z.literal("box"),
    data: z.array(fiveNumberSummary).min(1),
  }),
  z.object({
    title: label,
    type: z.literal("pie"),
    showPercentages: z.boolean().optional(),
    data: z
      .array(z.object({ x: label, y: numeric.nonnegative() }))
      .min(1)
      .refine(
        (rows) => rows.some((p) => p.y > 0),
        "A pie needs a positive slice",
      ),
  }),
  z.object({
    ...axes,
    type: z.literal("bar"),
    data: z.array(z.object({ x: label, y: numeric })).min(1),
  }),
  z.object({
    ...axes,
    type: z.enum(["line", "scatter"]),
    data: z.array(z.object({ x: numeric, y: numeric })).min(1),
  }),
]);
export type ChartSpec = z.infer<typeof chartSchema>;
const common = {
  chart: chartSchema.optional(),
  id: label,
  prompt: label,
  fields: z.array(label).refine(unique, "Duplicate field").default([]),
};
const options = z.array(label).min(2).refine(unique, "Duplicate option");
export const question = z
  .discriminatedUnion("type", [
    z.object({
      ...common,
      type: z.literal("choice"),
      options: z
        .array(
          z.object({
            text: label,
            credit: z.number().min(0).max(1),
            explanation: label.optional(),
          }),
        )
        .min(2),
    }),
    z.object({
      ...common,
      type: z.literal("select"),
      options,
      optionExplanations: z.record(label).optional(),
      correct: z.array(label).min(1).refine(unique),
    }),
    z.object({
      ...common,
      type: z.literal("text"),
      explanation: label.optional(),
      answers: z.array(label).min(1),
      fuzzy: z.boolean().default(false),
    }),
  ])
  .superRefine((q, ctx) => {
    if (
      q.type === "choice" &&
      (!q.options.some((o) => o.credit === 1) ||
        !unique(q.options.map((o) => o.text)))
    )
      ctx.addIssue({
        code: "custom",
        message: "Use distinct options and at least one full-credit answer",
      });
    if (
      q.type === "select" &&
      Object.keys(q.optionExplanations ?? {}).some(
        (key) => !q.options.includes(key),
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["optionExplanations"],
        message: "Explanations must reference existing options",
      });
    if (q.type === "select" && q.correct.some((a) => !q.options.includes(a)))
      ctx.addIssue({
        code: "custom",
        message: "Correct answers must match options",
      });
  });
export const appearanceSchema = z.object({
  icon: z.enum([
    "DNA",
    "Orbit",
    "Shapes",
    "Book",
    "Calculator",
    "Globe",
    "Music",
    "Flask",
  ]),
  pattern: z.enum(["Rings", "Waves", "Stripes", "Dots", "Solid"]),
  color: z.enum(["Lavender", "Seafoam", "Apricot", "Sky", "Rose", "Sage"]),
});
export type Appearance = z.infer<typeof appearanceSchema>;
export const poolFile = z.object({
  name: label.optional(),
  appearance: appearanceSchema.optional(),
  questions: z
    .array(question)
    .refine((q) => unique(q.map((x) => x.id)), "Question IDs must be unique"),
});
export type Question = z.infer<typeof question>;
export interface Pool {
  id: string;
  name: string;
  questions: Question[];
  theme: number;
  appearance?: Appearance;
}
export interface Attempt {
  response?: string[];
  questionSnapshot?: Question;
  sessionId?: string;
  id: string;
  pool: string;
  question: string;
  fields: string[];
  score: number;
  unknown?: boolean;
  time: number;
}
function similarity(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(
        Math.min(
          next[j - 1] + 1,
          row[j] + 1,
          row[j - 1] + Number(a[i - 1] !== b[j - 1]),
        ),
      );
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length, 1);
}
export function grade(q: Question, selected: string[]) {
  if (q.type === "choice")
    return q.options.find((o) => o.text === selected[0])?.credit ?? 0;
  if (q.type === "select")
    return Math.max(
      0,
      selected.reduce((n, a) => n + (q.correct.includes(a) ? 1 : -1), 0) /
        q.correct.length,
    );
  const normalize = (s: string) => s.trim().normalize("NFC").toLowerCase();
  const answer = normalize(selected[0] ?? "");
  return Math.max(
    ...q.answers.map((a) =>
      q.fuzzy && answer
        ? similarity(normalize(a), answer)
        : Number(normalize(a) === answer),
    ),
  );
}
export function fieldStats(attempts: Attempt[]) {
  const stats = new Map<string, { total: number; count: number }>();
  for (const attempt of attempts)
    for (const field of attempt.fields) {
      const s = stats.get(field) ?? { total: 0, count: 0 };
      stats.set(field, { total: s.total + attempt.score, count: s.count + 1 });
    }
  return stats;
}
export const selectionSchemes = {
  random: "Purely random",
  unseen: "Unseen questions only",
  missed: "Missed on latest attempt",
  everMissed: "Missed on any attempt",
  adaptive: "Prioritize weaker fields",
} as const;
export type SelectionScheme = keyof typeof selectionSchemes;

export function eligibleQuestions(
  questions: Question[],
  attempts: Attempt[],
  scheme: SelectionScheme,
) {
  if (scheme === "random" || scheme === "adaptive") return questions;
  if (scheme === "everMissed") {
    const missed = new Set(attempts.filter((a) => a.score < 1).map((a) => a.question));
    return questions.filter((q) => missed.has(q.id));
  }
  const latest = new Map<string, Attempt>();
  for (const attempt of attempts) {
    const previous = latest.get(attempt.question);
    if (!previous || attempt.time >= previous.time)
      latest.set(attempt.question, attempt);
  }
  return questions.filter((q) => {
    const last = latest.get(q.id);
    return scheme === "unseen" ? !last : last !== undefined && last.score < 1;
  });
}

export function draw(
  questions: Question[],
  attempts: Attempt[],
  adaptive: boolean,
) {
  if (!adaptive) return questions[Math.floor(Math.random() * questions.length)];
  const stats = fieldStats(attempts);
  const weighted = questions.map((q) => {
    const weakness = q.fields.map((f) => {
      const s = stats.get(f);
      return s ? 1 - s.total / s.count : 0.5;
    });
    return 1 + (weakness.length ? 3 * Math.max(...weakness) : 0);
  });
  let value = Math.random() * weighted.reduce((a, b) => a + b, 0);
  return questions[weighted.findIndex((w) => (value -= w) < 0)] ?? questions[0];
}
