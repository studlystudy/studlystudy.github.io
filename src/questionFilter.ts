import type { Question } from "./model";
export const typeNames = {
  choice: "Multiple choice",
  select: "Multiple select",
  text: "Text answer",
};

export function filterQuestions(
  questions: Question[],
  params: URLSearchParams,
) {
  const tag = params.get("tag");
  const query = (params.get("q") ?? "").trim().toLowerCase();
  return questions.filter(
    (q) =>
      (tag === null || q.fields.includes(tag)) &&
      (!query ||
        [q.prompt, typeNames[q.type], ...q.fields].some((s) =>
          s.toLowerCase().includes(query),
        )),
  );
}
