import { expect, it } from "vitest";
import { filterQuestions } from "./questionFilter";
import { question } from "./model";

it("uses an exact tag, intersects browser search, and preserves the pool's IDs", () => {
  const fields = ["A&B", "A&B II", "Other"];
  const cards = fields.map((field, i) =>
    question.parse({
      id: String(i),
      prompt: "A&B practice",
      fields: [field],
      type: "text",
      answers: ["1"],
    }),
  );
  const params = new URLSearchParams(
    new URLSearchParams({ tag: "A&B", q: "PRACTICE" }).toString(),
  );
  expect(filterQuestions(cards, params)).toEqual([cards[0]]);
  params.set("q", "missing");
  expect(filterQuestions(cards, params)).toEqual([]);
});
