import { describe, it, expect, vi } from "vitest";
import {
  question,
  poolFile,
  grade,
  draw,
  eligibleQuestions,
  fieldStats,
} from "./model";
import seeds from "./seeds.json";
const pool = poolFile.parse(seeds[0]);
describe("pool format and scoring", () => {
  it("validates example pools and rejects duplicate IDs", () => {
    seeds.forEach((p) => expect(poolFile.safeParse(p).success).toBe(true));
    expect(
      poolFile.safeParse({ questions: [pool.questions[0], pool.questions[0]] })
        .success,
    ).toBe(false);
  });
  it("scores configured choice credit", () => {
    const q = question.parse({
      id: "1",
      prompt: "Pick",
      type: "choice",
      options: [
        { text: "a", credit: 1 },
        { text: "b", credit: 0.4 },
      ],
    });
    expect(grade(q, ["b"])).toBe(0.4);
  });
  it("deducts incorrect selections", () => {
    expect(grade(pool.questions[4], ["Cell wall"])).toBe(0.5);
    expect(grade(pool.questions[4], ["Neuron", "Cell wall"])).toBe(0);
  });
  it("requires a match unless fuzzy grading is enabled", () => {
    const q = pool.questions[5];
    expect(grade(q, [" MITOSIS "])).toBe(1);
    expect(grade(q, ["mitosi"])).toBeCloseTo(6 / 7);
    expect(grade(question.parse({ ...q, fuzzy: false }), ["mitosi"])).toBe(0);
  });
  it("weights a weak field more heavily and keeps historical field snapshots", () => {
    const questions = [pool.questions[0], pool.questions[1]];
    const attempts = questions.map((q, i) => ({
      id: q.id,
      question: q.id,
      pool: "1",
      time: 0,
      score: i,
      fields: q.fields,
    }));
    expect(fieldStats(attempts).get("Genetics")?.total).toBe(1);
    const random = vi.spyOn(Math, "random").mockReturnValue(0.6);
    try {
      expect(draw(questions, attempts, false)).toBe(questions[1]);
      expect(draw(questions, attempts, true)).toBe(questions[0]);
    } finally {
      random.mockRestore();
    }
  });
});

it("limits unseen and missed schemes to matching questions and their latest scores", () => {
  const [unseen, missed, recovered, outside] = pool.questions;
  const attempt = (id: string, time: number, score: number) => ({
    id: String(time),
    time,
    score,
    question: id,
    pool: "1",
    fields: [],
  });
  const history = [
    attempt(recovered.id, 4, 1),
    attempt(recovered.id, 1, 0),
    attempt(missed.id, 3, 0.5),
    attempt(outside.id, 2, 0),
  ];
  const matching = [unseen, missed, recovered];
  expect(eligibleQuestions(matching, history, "unseen")).toEqual([unseen]);
  expect(eligibleQuestions(matching, history, "missed")).toEqual([missed]);
  expect(eligibleQuestions(matching, history, "everMissed")).toEqual([missed, recovered]);
  expect(eligibleQuestions([recovered], history, "unseen")).toEqual([]);
  expect(eligibleQuestions(matching, history, "random")).toEqual(matching);
});
