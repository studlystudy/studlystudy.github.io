import { AppearanceSettings, appearanceFor } from "./PoolAppearance";
import { QuestionChart } from "./QuestionChart";
import { RichText } from "./RichText";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Download, Plus, Trash2 } from "lucide-react";
import { Button } from "./components/ui/button";
import { changeQuestion, deletePool } from "./db";
import { question, type Pool, type Question } from "./model";

import { filterQuestions, typeNames } from "./questionFilter";
const makeRow = (
  text = "",
  credit = "0",
  checked = false,
  explanation = "",
) => ({
  explanation,
  key: crypto.randomUUID(),
  text,
  credit,
  checked,
});

function QuestionEditor({
  poolId,
  original,
  close,
}: {
  poolId: string;
  original: Question | null;
  close: () => void;
}) {
  const [id] = useState(() => original?.id ?? crypto.randomUUID());
  const [type, setType] = useState<Question["type"]>(
    original?.type ?? "choice",
  );
  const [solution, setSolution] = useState(
    original?.type === "text" ? (original.explanation ?? "") : "",
  );
  const [prompt, setPrompt] = useState(original?.prompt ?? "");
  const [chartSource, setChartSource] = useState(
    original?.chart ? JSON.stringify(original.chart, null, 2) : "",
  );
  const [fields, setFields] = useState(
    () => original?.fields.map((s) => makeRow(s)) ?? [],
  );
  const [rows, setRows] = useState(() => {
    if (original?.type === "choice")
      return original.options.map((o) =>
        makeRow(o.text, String(o.credit), o.credit === 1, o.explanation),
      );
    if (original?.type === "select")
      return original.options.map((s) =>
        makeRow(
          s,
          original.correct.includes(s) ? "1" : "0",
          original.correct.includes(s),
          Object.hasOwn(original.optionExplanations ?? {}, s)
            ? original.optionExplanations?.[s]
            : "",
        ),
      );
    if (original?.type === "text")
      return original.answers.map((s) => makeRow(s));
    return [makeRow("", "1", true), makeRow()];
  });
  const [fuzzy, setFuzzy] = useState(
    original?.type === "text" && original.fuzzy,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    let chart: unknown;
    try {
      if (chartSource.trim()) chart = JSON.parse(chartSource);
    } catch {
      setError("Chart data must be valid JSON.");
      return;
    }
    const common = {
      id,
      type,
      prompt,
      chart,
      fields: fields.map((f) => f.text),
    };
    const labels = rows.map((r) => r.text);
    const candidate =
      type === "choice"
        ? {
            ...common,
            options: rows.map((r) => ({
              text: r.text,
              credit: Number(r.credit),
              explanation: r.explanation.trim() || undefined,
            })),
          }
        : type === "select"
          ? {
              ...common,
              options: labels,
              optionExplanations: rows.some((r) => r.explanation.trim())
                ? Object.fromEntries(
                    rows
                      .filter((r) => r.explanation.trim())
                      .map((r) => [r.text.trim(), r.explanation.trim()]),
                  )
                : undefined,
              correct: rows.filter((r) => r.checked).map((r) => r.text),
            }
          : {
              ...common,
              answers: labels,
              fuzzy,
              explanation: solution.trim() || undefined,
            };
    const parsed = question.safeParse(candidate);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((i) => [i.path.join("."), i.message].filter(Boolean).join(" — "))
          .join(". "),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await changeQuestion(poolId, original, parsed.data);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the question.");
      setBusy(false);
    }
  }
  function updateRow(key: string, patch: Partial<ReturnType<typeof makeRow>>) {
    setRows(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }
  return (
    <form className="panel form editor" onSubmit={save}>
      <h2>{original ? "Edit question" : "Add question"}</h2>
      <fieldset disabled={busy} className="editor-body">
        <label>
          Prompt
          <textarea
            required
            autoFocus
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </label>
        <details open={original?.chart ? true : undefined}>
          <summary>Optional chart</summary>
          <label>
            Chart JSON
            <textarea
              rows={7}
              value={chartSource}
              onChange={(e) => setChartSource(e.target.value)}
              placeholder='{"type":"bar","title":"Scores","xLabel":"Score","yLabel":"Count","data":[{"x":"10","y":3}]}'
            />
          </label>
        </details>
        <label>
          Question type
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Question["type"])}
          >
            {Object.entries(typeNames).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Fields</legend>
          {fields.map((f, i) => (
            <div className="entry" key={f.key}>
              <label>
                Field {i + 1}
                <textarea
                  rows={1}
                  required
                  value={f.text}
                  onChange={(e) =>
                    setFields(
                      fields.map((row) =>
                        row.key === f.key
                          ? { ...row, text: e.target.value }
                          : row,
                      ),
                    )
                  }
                />
              </label>
              <Button
                type="button"
                variant="outline"
                aria-label={"Remove field " + (i + 1)}
                onClick={() =>
                  setFields(fields.filter((row) => row.key !== f.key))
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => setFields([...fields, makeRow()])}
          >
            Add field
          </Button>
        </fieldset>
        <fieldset>
          <legend>
            {type === "text" ? "Accepted answers" : "Answer options"}
          </legend>
          {type === "choice" && (
            <p>
              Set credit from 0 to 1. At least one option must award full
              credit.
            </p>
          )}
          {type === "select" && <p>Mark each correct option.</p>}
          {rows.map((row, i) => (
            <div className="entry" key={row.key}>
              <label>
                {type === "text" ? "Answer" : "Option"} {i + 1}
                <textarea
                  required
                  rows={1}
                  value={row.text}
                  onChange={(e) => updateRow(row.key, { text: e.target.value })}
                />
              </label>
              {type === "choice" && (
                <label>
                  Credit {i + 1}
                  <input
                    required
                    type="number"
                    step="any"
                    min="0"
                    max="1"
                    value={row.credit}
                    onChange={(e) =>
                      updateRow(row.key, { credit: e.target.value })
                    }
                  />
                </label>
              )}
              {type === "select" && (
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) =>
                      updateRow(row.key, { checked: e.target.checked })
                    }
                  />
                  Correct option {i + 1}
                </label>
              )}
              {type !== "text" && (
                <label>
                  Explanation for option {i + 1} (optional)
                  <textarea
                    rows={2}
                    value={row.explanation}
                    onChange={(e) =>
                      updateRow(row.key, { explanation: e.target.value })
                    }
                  />
                </label>
              )}
              <Button
                type="button"
                variant="outline"
                aria-label={"Remove answer " + (i + 1)}
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => setRows([...rows, makeRow()])}
          >
            {type === "text" ? "Add accepted answer" : "Add option"}
          </Button>
        </fieldset>
        {type === "text" && (
          <label>
            Solution explanation (optional)
            <textarea
              rows={3}
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
            />
          </label>
        )}
        {type === "text" && (
          <label className="tick">
            <input
              type="checkbox"
              checked={fuzzy}
              onChange={(e) => setFuzzy(e.target.checked)}
            />
            Allow partial credit for similar text
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <Button>Save question</Button>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
function exportPool(pool: Pool) {
  const body =
    JSON.stringify(
      {
        name: pool.name,
        questions: pool.questions,
        appearance: appearanceFor(pool),
      },
      null,
      2,
    ) + "\n";
  const url = URL.createObjectURL(
    new Blob([body], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    (pool.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") ||
      "question-pool") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Browser({ pool }: { pool: Pool }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tag = params.get("tag");
  const filter = params.get("q") ?? "";
  function setFilter(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { preventScrollReset: true });
  }
  const [editor, setEditor] = useState<Question | null | undefined>();
  const [deleting, setDeleting] = useState<Question | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = filterQuestions(pool.questions, params);
  async function removePool() {
    if (!window.confirm(`Permanently delete “${pool.name}”, all its questions, and its study history?`))
      return;
    setBusy(true);
    setError("");
    try {
      await deletePool(pool.id);
      navigate("/", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the pool.");
      setBusy(false);
    }
  }
  async function remove(q: Question) {
    setBusy(true);
    setError("");
    try {
      await changeQuestion(pool.id, q, null);
      setDeleting(null);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not delete the question.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link to="/" className="back">
        ‹ Your pools
      </Link>
      <div className="title">
        <h1>{pool.name}</h1>
        <Button variant="outline" onClick={() => exportPool(pool)}>
          <Download size={16} />
          Export JSON
        </Button>
      </div>
      {editor === undefined && (
        <AppearanceSettings
          key={JSON.stringify(appearanceFor(pool))}
          pool={pool}
        />
      )}
      {editor !== undefined ? (
        <QuestionEditor
          poolId={pool.id}
          original={editor}
          close={() => setEditor(undefined)}
        />
      ) : (
        <section className="panel browser">
          <Button variant="outline" disabled={busy} onClick={removePool}>
            <Trash2 size={16} /> Delete pool
          </Button>
          <div className="section-head">
            <h2>Questions ({matches.length})</h2>
            <Button
              onClick={() => {
                setDeleting(null);
                setEditor(null);
              }}
            >
              <Plus size={16} />
              Add question
            </Button>
          </div>
          {tag !== null && (
            <p>
              Tag · <strong>{tag}</strong>{" "}
              <button
                className="back"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.delete("tag");
                  setParams(next);
                }}
              >
                Clear tag
              </button>
            </p>
          )}
          <label className="filter">
            Search questions
            <input
              type="search"
              placeholder="Prompt, field, or type"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          {matches.length > 0 ? (
            <Button asChild>
              <Link
                to={{
                  pathname: "/study/" + pool.id,
                  search: params.toString(),
                }}
              >
                Study these ({matches.length})
              </Link>
            </Button>
          ) : (
            <Button disabled>Study these (0)</Button>
          )}
          {error && <p role="alert">{error}</p>}
          {!matches.length && (
            <p>
              {pool.questions.length
                ? "No matching questions."
                : "Add your first question to start studying."}
            </p>
          )}
          <ul>
            {matches.map((q) => (
              <li key={q.id}>
                <RichText text={q.prompt} heading={3} />
                <QuestionChart chart={q.chart} />
                <p>{[typeNames[q.type], ...q.fields].join(" · ")}</p>
                {deleting?.id === q.id ? (
                  <>
                    <p>
                      Delete this question? Previous study attempts will be
                      kept.
                    </p>
                    <div className="actions">
                      <Button disabled={busy} onClick={() => remove(deleting)}>
                        Confirm delete
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => {
                          setDeleting(null);
                          setError("");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="actions">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDeleting(null);
                        setEditor(q);
                        setError("");
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDeleting(q);
                        setError("");
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
export function PoolSettings({ pools }: { pools: Pool[] }) {
  const { id } = useParams();
  const pool = pools.find((p) => p.id === id);
  return pool ? (
    <Browser key={id} pool={pool} />
  ) : (
    <p>
      Pool unavailable. <Link to="/">Return to library</Link>
    </p>
  );
}
