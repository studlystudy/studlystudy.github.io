import type { Question } from "./model";
import { RichText } from "./RichText";

export function AnswerExplanation({
  question,
  response,
  enabled,
}: {
  question: Question;
  response: string[];
  enabled: boolean;
}) {
  if (!enabled) return null;
  const notes: { option?: string; explanation: string }[] = [];
  if (question.type === "text" && question.explanation)
    notes.push({ explanation: question.explanation });
  if (question.type === "choice") {
    for (const option of question.options) {
      if (
        option.explanation &&
        (response.includes(option.text) || option.credit === 1)
      )
        notes.push({ option: option.text, explanation: option.explanation });
    }
  }
  if (question.type === "select") {
    for (const [option, explanation] of Object.entries(
      question.optionExplanations ?? {},
    )) {
      if (response.includes(option) || question.correct.includes(option))
        notes.push({ option, explanation });
    }
  }
  if (!notes.length) return null;
  return (
    <section aria-label="Answer explanation" className="answer-explanation">
      <h4>Explanation</h4>
      {notes.map(({ option, explanation }) => (
        <div key={option ?? ""}>
          {option && <RichText text={option} />}
          <RichText text={explanation} />
        </div>
      ))}
    </section>
  );
}
