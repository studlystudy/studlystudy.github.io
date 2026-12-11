import { expect, it } from "vitest";
import { exportAttempts, poolTagStats, sessionStats } from "./statistics";
import { type Pool, type Attempt } from "./model";
const pool: Pool = {
  id: "p",
  name: "Pool",
  theme: 0,
  questions: ["a", "b"].map((id) => ({
    id,
    type: "text",
    prompt: id,
    fields: ["Math"],
    answers: ["1"],
    fuzzy: false,
  })),
};
const attempts: Attempt[] = [1, 0.5, 0].map((score, i) => ({
  id: String(i),
  question: "a",
  pool: "p",
  fields: ["Math"],
  score,
  time: 3 - i,
  sessionId: [undefined, "s2", "s1"][i],
}));
it("counts repeated attempts for accuracy and unique current questions for coverage", () => {
  expect(
    poolTagStats(pool, [...attempts, { ...attempts[0], pool: "other" }]),
  ).toEqual([
    { field: "Math", attempts: 3, correct: 1, seen: 1, available: 2 },
  ]);
});
it("orders sessions, includes partial credit and leaves legacy attempts ungrouped", () => {
  expect(sessionStats([...attempts, { ...attempts[1], time: 4 }])).toEqual([
    { id: "s1", start: 1, count: 1, credit: 0 },
    { id: "s2", start: 2, count: 2, credit: 1 },
  ]);
});

it("exports retries in order and distinguishes saved responses from older scores", () => {
  const snapshot = { ...pool.questions[0], prompt: "Original prompt" };
  const result = exportAttempts([pool], [
    { ...attempts[0], response: ["1"], questionSnapshot: snapshot },
    attempts[1],
    { ...attempts[2], unknown: true, question: "removed" },
  ]);
  expect(result.attempts).toMatchObject([
    { responseStatus: "dontKnow", response: [], question: null },
    { responseStatus: "notRecorded", response: null, score: 0.5, questionSource: "currentPool" },
    { response: ["1"], question: snapshot, questionSource: "atSubmission" },
  ]);
});
