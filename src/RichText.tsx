import { memo, useMemo } from "react";
import { Marked } from "marked";
import katex from "katex";
import DOMPurify from "dompurify";

// Tokenize formulas alongside Markdown so code spans and fences stay literal.
const formula =
  /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d))/;
const markdown = new Marked({
  extensions: [
    {
      name: "formula",
      level: "inline",
      start: (source) => source.search(/\$|\\[([]/),
      tokenizer(source) {
        const match = formula.exec(source);
        if (match)
          return {
            type: "formula",
            raw: match[0],
            tex: match[1] ?? match[2] ?? match[3] ?? match[4],
            display: !!(match[1] || match[2]),
          };
      },
      renderer(token) {
        return katex.renderToString(token.tex, {
          output: "mathml",
          displayMode: token.display,
          throwOnError: false,
          trust: false,
        });
      },
    },
  ],
});

export const RichText = memo(function RichText({
  text,
  heading,
}: {
  text: string;
  heading?: number;
}) {
  const html = useMemo(
    () =>
      DOMPurify.sanitize(markdown.parse(text, { async: false }), {
        USE_PROFILES: { html: true, mathMl: true },
        ADD_TAGS: ["semantics", "annotation"],
        FORBID_TAGS: [
          "style",
          "img",
          "video",
          "audio",
          "source",
          "form",
          "input",
          "button",
          "select",
          "textarea",
          "iframe",
          "details",
          "dialog",
        ],
        FORBID_ATTR: [
          "style",
          "id",
          "class",
          "name",
          "hidden",
          "tabindex",
          "autofocus",
          "contenteditable",
          "popover",
          "slot",
          "role",
          "inert",
        ],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
      }),
    [text],
  );
  return (
    <div
      className="rich-text"
      role={heading ? "heading" : undefined}
      aria-level={heading}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

export function RichAnswers({ answers }: { answers: string[] }) {
  return (
    <div className="rich-answers">
      {answers.map((answer, i) => (
        <RichText key={i} text={answer} />
      ))}
    </div>
  );
}
