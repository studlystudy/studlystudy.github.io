// @vitest-environment jsdom
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { question } from "./model";
import { AnswerExplanation } from "./AnswerExplanation";

const base = { id: "test", prompt: "Choose an answer" };
function feedback(input: unknown, response: string[], enabled = true) {
  return renderToStaticMarkup(
    <AnswerExplanation
      question={question.parse(input)}
      response={response}
      enabled={enabled}
    />,
  );
}
it("explains the submitted choice and the solution, including an unknown response", () => {
  const q = {
    ...base,
    type: "choice",
    options: [
      { text: "A", credit: 1, explanation: "Full rationale" },
      { text: "B", credit: 0.5, explanation: "Partial rationale" },
      { text: "C", credit: 0, explanation: "Other rationale" },
    ],
  };
  expect(feedback(q, ["B"])).toContain("Partial rationale");
  expect(feedback(q, ["B"])).not.toContain("Other rationale");
  expect(feedback(q, [])).toContain("Full rationale");
  expect(feedback(q, ["A"], false)).toBe("");
});
it("preserves select explanations and rejects stale option references", () => {
  const q = {
    ...base,
    type: "select",
    options: ["A", "B"],
    correct: ["A"],
    optionExplanations: { A: "Required", B: "Extra" },
  };
  expect(feedback(q, ["B"])).toContain("Required");
  expect(feedback(q, ["B"])).toContain("Extra");
  expect(
    question.safeParse({ ...q, optionExplanations: { C: "Stale" } }).success,
  ).toBe(false);
});
it("renders a worked solution with Markdown only when provided", () => {
  const q = { ...base, type: "text", answers: ["4"] };
  expect(feedback(q, [])).toBe("");
  expect(feedback({ ...q, explanation: "**Double** two." }, ["3"])).toContain(
    "<strong>Double</strong>",
  );
});
