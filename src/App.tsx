import { downloadJson } from "./downloadJson";
import { exportAttempts } from "./statistics";
import { PoolCover, appearanceFor } from "./PoolAppearance";
import { filterQuestions } from "./questionFilter";
import { TagCharts, SessionTrend } from "./StudyCharts";
import { AnswerExplanation } from "./AnswerExplanation";
import { QuestionChart } from "./QuestionChart";
import { RichText, RichAnswers } from "./RichText";
import { PoolSettings } from "./PoolSettings";
import { examples } from "./examples";
import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  HashRouter,
  Link,
  NavLink,
  Navigate,
  Routes,
  Route,
  useParams,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Layers,
  LayoutGrid,
  Upload,
  BookOpen,
  Play,
  Check,
  Target,
  LibraryBig,
  Activity,
  Search,
  Plus,
  FileJson,
  Settings,
  Star,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { db, importFile, saveAttempt } from "./db";
import {
  grade,
  selectionSchemes,
  eligibleQuestions,
  type SelectionScheme,
  draw,
  fieldStats,
  type Pool,
  type Attempt,
  type Question,
} from "./model";
function Metrics({ pools, attempts }: { pools: Pool[]; attempts: Attempt[] }) {
  const metrics = [
    [LibraryBig, pools.length, "Question pools"],
    [Layers, pools.reduce((n, p) => n + p.questions.length, 0), "Questions"],
    [
      Target,
      attempts.length
        ? Math.round(
            (attempts.reduce((n, a) => n + a.score, 0) / attempts.length) * 100,
          ) + "%"
        : "—",
      "Average accuracy",
    ],
  ] as const;
  return (
    <div className="metrics">
      {metrics.map(([Icon, value, label]) => (
        <div key={label}>
          <Icon size={20} />
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
const currentPoolKey = "studly.currentPool";
function Dashboard({
  pools,
  attempts,
}: {
  pools: Pool[];
  attempts: Attempt[];
}) {
  const [filter, setFilter] = useState("");
  const key = currentPoolKey;
  const [starredId, setStarredId] = useState(() => localStorage.getItem(key));
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (
        event.storageArea === localStorage &&
        (event.key === key || event.key === null)
      ) {
        setStarredId(localStorage.getItem(key));
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const current = pools.find((p) => p.id === starredId);
  function toggleStar(id: string) {
    const next = localStorage.getItem(key) === id ? null : id;
    if (next === null) localStorage.removeItem(key);
    else localStorage.setItem(key, next);
    setStarredId(next);
  }
  return (
    <>
      <div className="title">
        <h1>Study dashboard</h1>
        <Button asChild>
          <Link to="/import">
            <Upload size={17} />
            Import questions
          </Link>
        </Button>
      </div>
      <section className="hero">
        <div>
          <span className="kicker">
            <BookOpen size={15} /> CURRENTLY STUDYING
          </span>
          {current ? (
            <>
              <h2>{current.name}</h2>
              <p>
                {current.questions.length}{" "}
                {current.questions.length === 1 ? "question" : "questions"}{" "}
                <b>·</b>{" "}
                {new Set(current.questions.flatMap((q) => q.fields)).size}{" "}
                fields
              </p>
              <Button asChild>
                <Link
                  to={
                    (current.questions.length ? "/study/" : "/pool/") +
                    current.id
                  }
                >
                  <Play size={15} fill="currentColor" />
                  {current.questions.length
                    ? "Start studying"
                    : "Add questions"}
                </Link>
              </Button>
            </>
          ) : (
            <p>Star a pool below to keep it here.</p>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="desk">
            <i />
            <i />
            <div className="paper">
              {current ? (
                <PoolCover appearance={appearanceFor(current)} />
              ) : (
                <span>✳</span>
              )}
              <div className="paper-lines" />
              <b>✦</b>
            </div>
          </div>
        </div>
      </section>
      <Metrics pools={pools} attempts={attempts} />
      <div className="section-head">
        <h2>Your pools</h2>
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Search pools"
            placeholder="Search pools"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <div className="grid">
        {pools
          .filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))
          .map((p) => (
            <article className="pool" key={p.id}>
              <PoolCover appearance={appearanceFor(p)} />
              <div className="pool-info">
                <div className="pool-heading">
                  <h3>{p.name}</h3>
                  <button
                    className="pool-star"
                    type="button"
                    aria-label={"Star " + p.name}
                    aria-pressed={current?.id === p.id}
                    title={
                      current?.id === p.id
                        ? "Remove from Currently studying"
                        : "Set as Currently studying"
                    }
                    onClick={() => toggleStar(p.id)}
                  >
                    <Star
                      aria-hidden="true"
                      size={20}
                      fill={current?.id === p.id ? "currentColor" : "none"}
                    />
                  </button>
                </div>
                <p>
                  <Layers size={15} />
                  {p.questions.length}{" "}
                  {p.questions.length === 1 ? "question" : "questions"}
                </p>
                <div className="actions pool-actions">
                  {p.questions.length ? (
                    <Button asChild>
                      <Link
                        to={"/study/" + p.id}
                        aria-label={
                          "Study " +
                          p.name +
                          ", " +
                          p.questions.length +
                          " questions"
                        }
                      >
                        <Play size={15} />
                        Study
                      </Link>
                    </Button>
                  ) : (
                    <Button disabled>Study</Button>
                  )}
                  <Button variant="outline" asChild>
                    <Link
                      to={"/pool/" + p.id}
                      aria-label={"Settings for " + p.name}
                    >
                      <Settings size={15} />
                      Settings
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
      </div>
      {!pools.some((p) =>
        p.name.toLowerCase().includes(filter.toLowerCase()),
      ) && <p>No matching pools.</p>}
    </>
  );
}
function Importer({ pools }: { pools: Pool[] }) {
  const [target, setTarget] = useState(""),
    [replace, setReplace] = useState(false),
    [name, setName] = useState(""),
    [file, setFile] = useState<File>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const nav = useNavigate();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      await importFile(JSON.parse(await file.text()), name, target, replace);
      nav("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Import questions</h1>
      <form className="panel form import-form" onSubmit={submit}>
        <label>
          Destination pool
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setReplace(false);
            }}
          >
            <option value="">Create a new pool</option>
            {pools.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {target ? (
          <label>
            Import mode
            <select
              value={String(replace)}
              onChange={(e) => setReplace(e.target.value === "true")}
            >
              <option value="false">Append questions</option>
              <option value="true">Replace all questions</option>
            </select>
          </label>
        ) : (
          <label>
            Pool name
            <input
              placeholder="Use the name in the file"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label className="file">
          <FileJson />
          Question file
          <input
            type="file"
            required
            accept=".json,application/json"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        <section aria-label="Download example question files">
          <h2>Download example question files</h2>
          <ul>
            {examples.map(({ filename, url }) => (
              <li key={filename}>
                <a href={url} download={filename.split("/").pop()}>
                  {filename}
                </a>
              </li>
            ))}
          </ul>
        </section>
        {replace && (
          <p>
            Importing will replace every question in this pool. Answer history
            is retained.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy}>
          <Plus size={16} />
          Import questions
        </Button>
      </form>
    </>
  );
}
function fullCreditAnswers(q: Question) {
  if (q.type === "text") return q.answers;
  if (q.type === "select") return q.correct;
  return q.options.filter((o) => o.credit === 1).map((o) => o.text);
}
interface SessionAnswer {
  question: Question;
  response: string[];
  unknown: boolean;
  score: number;
}
interface SessionConfig {
  questions: Question[];
  scheme: SelectionScheme;
  explainCorrect: boolean;
  explainIncorrect: boolean;
  count: number;
  started: number;
  duration: number;
}
type StudyProps = { pool: Pool; attempts: Attempt[] };
function clockText(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
function SessionSetup({
  pool,
  attempts,
  selection,
}: StudyProps & { selection?: string }) {
  const schemeKey = "studly.selectionScheme." + pool.id;
  const [scheme, setScheme] = useState<SelectionScheme>(() => {
    const saved = localStorage.getItem(schemeKey);
    if (saved && Object.hasOwn(selectionSchemes, saved))
      return saved as SelectionScheme;
    return localStorage.getItem("adaptive") === "true" ? "adaptive" : "random";
  });
  const eligible = eligibleQuestions(pool.questions, attempts, scheme);
  const total = eligible.length;
  const [size, setSize] = useState("10");
  const count = size === "all" ? total : Math.min(Number(size), total);
  const [explainCorrect, setExplainCorrect] = useState(false);
  const [explainIncorrect, setExplainIncorrect] = useState(true);
  const [timed, setTimed] = useState(false);
  const [minutes, setMinutes] = useState("10");
  const [config, setConfig] = useState<SessionConfig | null>(null);
  if (config)
    return (
      <Session
        pool={pool}
        attempts={attempts}
        config={config}
        onRestart={() => setConfig(null)}
      />
    );
  return (
    <>
      <Link to="/" className="back">
        ‹ Your pools
      </Link>
      <h1>{pool.name}</h1>
      <form
        className="panel form session-setup"
        onSubmit={(e) => {
          e.preventDefault();
          if (!count) return;
          setConfig({
            questions: eligible,
            scheme,
            explainCorrect,
            explainIncorrect,
            count,
            started: Date.now(),
            duration: timed ? Number(minutes) * 60000 : 0,
          });
        }}
      >
        <h2>Set up your session</h2>
        {selection && <p>{selection}</p>}
        <label>
          Question selection
          <select
            value={scheme}
            onChange={(e) => {
              const next = e.target.value as SelectionScheme;
              setScheme(next);
              localStorage.setItem(schemeKey, next);
            }}
          >
            {Object.entries(selectionSchemes).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {scheme === "missed" && (
          <p>
            Review questions whose latest answer earned less than full credit.
          </p>
        )}
        {scheme === "everMissed" && (
          <p>Includes questions you missed even if you later answered correctly.</p>
        )}
        {!total && (
          <p role="status">
            {scheme === "unseen"
              ? "You’ve already attempted every matching question."
              : scheme === "missed"
                ? "No latest attempts to review. To revisit earlier misses, choose “Missed on any attempt”."
                : "No matching questions to review."}{" "}
            Choose another selection scheme to study.
          </p>
        )}
        <label>
          Session size
          <select
            disabled={!total}
            value={count === total ? "all" : String(count)}
            onChange={(e) => setSize(e.target.value)}
          >
            {[10, 20, 50]
              .filter((n) => n < total)
              .map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            <option value="all">
              {selection || scheme === "unseen" || scheme === "missed" || scheme === "everMissed"
                ? "All matching questions"
                : "Full pool"}{" "}
              ({total})
            </option>
          </select>
        </label>
        <label className="timer-toggle">
          <input
            type="checkbox"
            checked={timed}
            onChange={(e) => setTimed(e.target.checked)}
          />
          Set a session timer
        </label>
        {timed && (
          <label>
            Time limit (minutes)
            <input
              type="number"
              min="1"
              step="1"
              required
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
        )}
        <fieldset>
          <legend>Answer explanations</legend>
          <label className="timer-toggle">
            <input
              type="checkbox"
              checked={explainCorrect}
              onChange={(e) => setExplainCorrect(e.target.checked)}
            />
            Show after correct answers
          </label>
          <label className="timer-toggle">
            <input
              type="checkbox"
              checked={explainIncorrect}
              onChange={(e) => setExplainIncorrect(e.target.checked)}
            />
            Show after incorrect or partially correct answers
          </label>
        </fieldset>
        <Button disabled={!total}>
          <Play size={16} />
          Start session
        </Button>
      </form>
    </>
  );
}
function Session({
  pool,
  attempts,
  config,
  onRestart,
}: StudyProps & { config: SessionConfig; onRestart: () => void }) {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [q, setQ] = useState<Question>(() =>
      draw(config.questions, attempts, config.scheme === "adaptive"),
    ),
    [seen, setSeen] = useState([q.id]),
    [selected, setSelected] = useState<string[]>([]),
    [result, setResult] = useState<number>(),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const [showCorrect, setShowCorrect] = useState(
    () => localStorage.getItem("showCorrectAnswer") !== "false",
  );
  const [report, setReport] = useState<SessionAnswer[]>([]);
  const lock = useRef(false);
  const [now, setNow] = useState(config.started);
  const [cardStart, setCardStart] = useState(config.started);
  const [answeredAt, setAnsweredAt] = useState<number>();
  const deadline = config.started + config.duration;
  const remaining = Math.max(0, deadline - now);
  const elapsed = Math.max(0, (answeredAt ?? now) - cardStart);
  const pace = config.duration / config.count;
  const expired = config.duration > 0 && remaining === 0;
  useEffect(() => {
    if (!config.duration || done || expired) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [config.duration, done, expired]);
  async function submit(unknown: boolean) {
    if (
      lock.current ||
      (!unknown && !selected.some((s) => s.trim())) ||
      result !== undefined
    )
      return;
    const submittedAt = Date.now();
    if (config.duration && submittedAt >= deadline) {
      setNow(submittedAt);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const score = unknown ? 0 : grade(q, selected);
      await saveAttempt({
        response: unknown ? [] : selected,
        questionSnapshot: q,
        sessionId,
        id: crypto.randomUUID(),
        pool: pool.id,
        question: q.id,
        fields: q.fields,
        unknown,
        score,
        time: Date.now(),
      });
      if (unknown) setSelected([]);
      setReport((entries) => [
        ...entries,
        { question: q, response: unknown ? [] : selected, unknown, score },
      ]);
      setAnsweredAt(submittedAt);
      setResult(score);
    } catch {
      setError("Could not save your answer. Please retry.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  function next() {
    if (seen.length >= config.count) {
      setDone(true);
      return;
    }
    const available = config.questions.filter((x) => !seen.includes(x.id));
    const started = Date.now();
    setNow(started);
    setCardStart(started);
    setAnsweredAt(undefined);
    const item = draw(available, attempts, config.scheme === "adaptive");
    setSeen([...seen, item.id]);
    setQ(item);
    setSelected([]);
    setResult(undefined);
    setDone(false);
  }
  return (
    <>
      <Link to="/" className="back">
        ‹ Your pools
      </Link>
      <h1>{pool.name}</h1>
      {done || (expired && !saving) ? (
        <div className="panel">
          <h2>Session complete</h2>
          {expired && <p>Time limit reached.</p>}
          {error && <p role="alert">{error}</p>}
          <p>
            {report.length} of {config.count} answered
            {report.length > 0 && (
              <>
                {" "}
                ·{" "}
                {Math.round(
                  (100 * report.reduce((n, a) => n + a.score, 0)) /
                    report.length,
                )}
                % average credit
              </>
            )}
          </p>
          <ol className="report">
            {report.map(({ question, response, unknown, score }) => (
              <li key={question.id}>
                <RichText text={question.prompt} heading={3} />
                <QuestionChart chart={question.chart} />
                <div>
                  Your answer ·{" "}
                  {unknown ? (
                    "I don't know"
                  ) : question.type === "text" ? (
                    response.join(", ")
                  ) : (
                    <RichAnswers answers={response} />
                  )}
                </div>
                <div>
                  Full-credit answer ·{" "}
                  <RichAnswers answers={fullCreditAnswers(question)} />
                </div>
                <strong>{Math.round(score * 100)}% credit</strong>
                <AnswerExplanation
                  question={question}
                  response={response}
                  enabled={
                    score === 1
                      ? config.explainCorrect
                      : config.explainIncorrect
                  }
                />
              </li>
            ))}
          </ol>
          <Button onClick={onRestart}>Study again</Button>
        </div>
      ) : (
        <>
          <div className="study-settings">
            <label className="mode">
              <input
                type="checkbox"
                role="switch"
                checked={showCorrect}
                onChange={(e) => {
                  setShowCorrect(e.target.checked);
                  localStorage.setItem(
                    "showCorrectAnswer",
                    String(e.target.checked),
                  );
                }}
              />
              Show correct answer after each question
            </label>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(false);
            }}
            className="panel study"
          >
            {config.duration > 0 && (
              <div className="session-clock">
                <div>
                  Session remaining{" "}
                  <strong>
                    {clockText(Math.ceil(remaining / 1000) * 1000)}
                  </strong>
                </div>
                <progress
                  aria-label="Session time remaining"
                  value={remaining}
                  max={config.duration}
                />
                <div className={elapsed > pace ? "over-pace" : ""}>
                  Time on question <strong>{clockText(elapsed)}</strong> ·{" "}
                  {elapsed > pace ? "Over target" : "Target"} {clockText(pace)}
                </div>
              </div>
            )}
            <small>
              QUESTION {seen.length} OF {config.count}
            </small>
            <div className="tags">
              {q.fields.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </div>
            <RichText text={q.prompt} heading={2} />
            <QuestionChart chart={q.chart} />
            <p>
              {q.type === "choice"
                ? "Choose one answer."
                : q.type === "select"
                  ? "Select all that apply."
                  : "Enter your answer."}
            </p>
            <fieldset disabled={saving || result !== undefined}>
              {q.type === "text" ? (
                <input
                  aria-label="Your answer"
                  value={selected[0] ?? ""}
                  onChange={(e) => setSelected([e.target.value])}
                />
              ) : (
                q.options.map((option) => {
                  const text =
                    typeof option === "string" ? option : option.text;
                  return (
                    <label className="option" key={text}>
                      <input
                        type={q.type === "choice" ? "radio" : "checkbox"}
                        name="answer"
                        checked={selected.includes(text)}
                        onChange={() =>
                          setSelected(
                            q.type === "choice"
                              ? [text]
                              : selected.includes(text)
                                ? selected.filter((s) => s !== text)
                                : [...selected, text],
                          )
                        }
                      />
                      <RichText text={text} />
                    </label>
                  );
                })
              )}
            </fieldset>
            {error && <p role="alert">{error}</p>}
            {result === undefined ? (
              <div className="actions">
                <Button disabled={saving || !selected.some((s) => s.trim())}>
                  <Check size={16} />
                  Submit answer
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  disabled={saving}
                  onClick={() => submit(true)}
                >
                  I don't know
                </Button>
              </div>
            ) : (
              <div aria-live="polite">
                {showCorrect ? (
                  <>
                    <h3>{Math.round(result * 100)}% credit</h3>
                    <div>
                      Full-credit answer ·{" "}
                      <RichAnswers answers={fullCreditAnswers(q)} />
                    </div>
                    <AnswerExplanation
                      question={q}
                      response={selected}
                      enabled={
                        result === 1
                          ? config.explainCorrect
                          : config.explainIncorrect
                      }
                    />
                  </>
                ) : (
                  <p>
                    Answer recorded. Feedback will appear in your session
                    report.
                  </p>
                )}
                <Button type="button" onClick={() => next()}>
                  {seen.length === config.count
                    ? "Finish session"
                    : "Next question"}
                </Button>
              </div>
            )}
          </form>
        </>
      )}
    </>
  );
}
function Study({ pools, attempts }: { pools: Pool[]; attempts: Attempt[] }) {
  const { id } = useParams();
  const pool = pools.find((p) => p.id === id);
  const [params] = useSearchParams();
  const tag = params.get("tag"),
    query = params.get("q");
  const selection = [tag && "Tag · " + tag, query && "Search · " + query]
    .filter(Boolean)
    .join(" / ");
  const questions = pool ? filterQuestions(pool.questions, params) : [];
  if (pool && selection && !questions.length)
    return (
      <p>
        No matching questions.{" "}
        <Link
          className="back"
          to={{ pathname: "/pool/" + pool.id, search: params.toString() }}
        >
          Browse questions
        </Link>
      </p>
    );
  if (pool && !pool.questions.length)
    return (
      <p>
        This pool is empty.{" "}
        <Link className="back" to={"/pool/" + pool.id}>
          Add a question
        </Link>
      </p>
    );
  return pool ? (
    <SessionSetup
      key={JSON.stringify([id, selection, questions])}
      selection={selection}
      pool={{ ...pool, questions }}
      attempts={attempts.filter((a) => a.pool === id)}
    />
  ) : (
    <p>
      Pool unavailable. <Link to="/">Return to library</Link>
    </p>
  );
}
function normalizeTagSort(value: string | null) {
  return value === "least" ||
    value === "most" ||
    value === "least-competent" ||
    value === "most-competent"
    ? value
    : "name";
}
function rememberedTagSort(poolId: string) {
  return normalizeTagSort(localStorage.getItem("studly.tagSort." + poolId));
}
function Stats({ pools, attempts }: { pools: Pool[]; attempts: Attempt[] }) {
  const [params, setParams] = useSearchParams();
  const id = params.get("pool");
  const pool = pools.find((p) => p.id === id);
  const sortParam = params.get("sort");
  // Pin both defaults into this history entry before the preferences can change.
  if (id === null || (id !== "" && !pool) || (pool && sortParam === null)) {
    const next = new URLSearchParams(params);
    const target =
      id === null
        ? pools.find((p) => p.id === localStorage.getItem(currentPoolKey))
        : pool;
    next.set("pool", target?.id ?? "");
    if (!target) next.delete("sort");
    else if (sortParam === null) next.set("sort", rememberedTagSort(target.id));
    return (
      <Navigate replace to={{ pathname: "/stats", search: next.toString() }} />
    );
  }
  const tagSort = normalizeTagSort(sortParam);
  const rows = attempts.filter((a) => !id || a.pool === id);
  return (
    <>
      <h1>Study statistics</h1>
      <Metrics
        pools={pools.filter((p) => !id || p.id === id)}
        attempts={rows}
      />
      <section className="panel">
        <label>
          Pool{" "}
          <select
            value={id}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set("pool", e.target.value);
              if (e.target.value)
                next.set("sort", rememberedTagSort(e.target.value));
              else next.delete("sort");
              setParams(next);
            }}
          >
            <option value="">All pools</option>
            {pools.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline" disabled={!rows.length} onClick={() =>
          downloadJson("studly-answer-history.json", exportAttempts(pools, rows))
        }>
          Export answer history (JSON)
        </Button>
        {pool && (
          <label className="tag-sort">
            Sort tags by{" "}
            <select
              value={tagSort}
              onChange={(e) => {
                const next = new URLSearchParams(params);
                localStorage.setItem(
                  "studly.tagSort." + pool.id,
                  e.target.value,
                );
                next.set("sort", e.target.value);
                setParams(next);
              }}
            >
              <option value="name">Tag name (A–Z)</option>
              <option value="least">Least complete first</option>
              <option value="most">Most complete first</option>
              <option value="least-competent">Least competent first</option>
              <option value="most-competent">Most competent first</option>
            </select>
          </label>
        )}
      </section>
      {pool && (
        <TagCharts key={pool.id} pool={pool} attempts={rows} sort={tagSort} />
      )}
      <SessionTrend attempts={rows} />
      <section className="panel">
        <h2>Field proficiency</h2>
        {rows.length === 0 && (
          <p>Submit an answer to see your proficiency here.</p>
        )}
        {[...fieldStats(rows)]
          .sort(([, a], [, b]) => a.total / a.count - b.total / b.count)
          .map(([field, s]) => (
            <div className="stat" key={field}>
              <strong>{field}</strong>
              <span>
                {s.count} {s.count === 1 ? "attempt" : "attempts"} ·{" "}
                {Math.round((100 * s.total) / s.count)}%
              </span>
            </div>
          ))}
        <h2>Question proficiency</h2>
        {pools
          .filter((p) => !id || p.id === id)
          .flatMap((p) =>
            p.questions.map((q) => {
              const history = rows.filter(
                (a) => a.pool === p.id && a.question === q.id,
              );
              return history.length ? (
                <div className="stat" key={p.id + "-" + q.id}>
                  <RichText text={q.prompt} />
                  <strong>
                    {Math.round(
                      (100 * history.reduce((n, a) => n + a.score, 0)) /
                        history.length,
                    )}
                    %
                  </strong>
                </div>
              ) : null;
            }),
          )}
      </section>
    </>
  );
}
function Main() {
  const pools = useLiveQuery(() => db.pools.toArray()),
    attempts = useLiveQuery(() => db.attempts.toArray());
  return (
    <>
      <header>
        <div className="bar">
          <Link to="/" className="brand">
            <span>
              <Layers size={23} />
            </span>
            Studly
          </Link>
          <nav>
            <NavLink end to="/">
              <LayoutGrid size={17} />
              Library
            </NavLink>
            <NavLink to="/stats">
              <Activity size={17} />
              Statistics
            </NavLink>
          </nav>
        </div>
      </header>
      <main>
        {pools && attempts ? (
          <Routes>
            <Route path="/" element={<Dashboard {...{ pools, attempts }} />} />
            <Route path="/stats" element={<Stats {...{ pools, attempts }} />} />
            <Route path="/pool/:id" element={<PoolSettings pools={pools} />} />
            <Route path="/import" element={<Importer pools={pools} />} />
            <Route
              path="/study/:id"
              element={<Study {...{ pools, attempts }} />}
            />
            <Route path="*" element={<Link to="/">Return to library</Link>} />
          </Routes>
        ) : (
          <p>Opening your library…</p>
        )}
      </main>
      <footer className="site-footer">
        <details>
          <summary>How Studly stores your data</summary>
          <p>
            Studly saves question pools and study history in this browser using
            IndexedDB. It also remembers your starred pool and study preferences
            on this device and caches app files for offline use. Clearing this
            site’s data in your browser removes these records. You can export
            your question pools from Settings first.
          </p>
        </details>
        <p>
          © 2026 Athan Clark ·{" "}
          <a href="https://github.com/studlystudy/studlystudy.github.io/blob/master/LICENSE">
            GPLv3
          </a>{" "}
          ·{" "}
          <a href="https://github.com/studlystudy/studlystudy.github.io">
            Source code
          </a>
        </p>
      </footer>
    </>
  );
}
export default function App() {
  return (
    <HashRouter>
      <Main />
    </HashRouter>
  );
}
