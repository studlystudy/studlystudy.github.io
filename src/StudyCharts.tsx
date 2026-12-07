import type { Pool, Attempt } from "./model";
import { poolTagStats, sessionStats } from "./statistics";

export function TagCharts({
  pool,
  attempts,
  sort = "name",
}: {
  pool: Pool;
  attempts: Attempt[];
  sort?: "name" | "least" | "most" | "least-competent" | "most-competent";
}) {
  const tags = poolTagStats(pool, attempts);
  if (!tags.length)
    return <p>This pool has no tagged questions or attempts yet.</p>;
  const tagHref = (tag: string) =>
    "#/pool/" +
    encodeURIComponent(pool.id) +
    "?" +
    new URLSearchParams({ tag });
  const list = tags.map((tag, index) => ({ tag, index }));
  if (sort !== "name") {
    const competence = sort === "least-competent" || sort === "most-competent";
    const ascending = sort === "least" || sort === "least-competent";
    list.sort(({ tag: a }, { tag: b }) => {
      const totalA = competence ? a.attempts : a.available;
      const totalB = competence ? b.attempts : b.available;
      if (!totalA || !totalB) return Number(!totalA) - Number(!totalB);
      // Successes / attempts orders tags exactly like successes / failures,
      // including perfect records, without dividing by zero failures.
      const difference = (competence ? a.correct : a.seen) / totalA
                       - (competence ? b.correct : b.seen) / totalB;
      return ascending ? difference : -difference;
    });
  }
  const labelStep = Math.ceil(tags.length / 16);
  const point = (i: number, r: number) => {
    const angle = (2 * Math.PI * i) / tags.length - Math.PI / 2;
    return { x: 150 + r * Math.cos(angle), y: 145 + r * Math.sin(angle) };
  };
  const coords = (i: number, r: number) => {
    const p = point(i, r);
    return p.x + "," + p.y;
  };
  const measured = tags.flatMap((tag, i) => {
    if (!tag.attempts) return [];
    const rate = tag.correct / tag.attempts;
    return [{ field: tag.field, rate, ...point(i, 105 * rate) }];
  });
  const Outline = measured.length > 2 ? "polygon" : "polyline";
  return (
    <section className="panel tag-charts">
      <h2>Accuracy and coverage by tag</h2>
      <p>
        Accuracy counts full-credit answers out of all attempts. Coverage counts
        distinct questions attempted in the current pool.
      </p>
      <div className="tag-layout">
        {tags.length >= 3 && (
          <figure>
            <svg
              viewBox="0 0 300 290"
              role="group"
              aria-label="Tag accuracy radar. The center is zero percent and the outer ring is 100 percent. Values and tag names are listed below."
            >
              {[0.25, 0.5, 0.75, 1].map((r) => (
                <polygon
                  key={r}
                  points={tags.map((_, i) => coords(i, r * 105)).join(" ")}
                  fill="none"
                  stroke="#ddd8e9"
                />
              ))}
              {tags.map((t, i) => {
                const p = point(i, 105),
                  label = point(i, 124);
                return (
                  <a
                    key={t.field}
                    href={tagHref(t.field)}
                    aria-label={"Browse " + t.field + " questions"}
                  >
                    <title>{i + 1 + ". " + t.field}</title>
                    <line
                      x1="150"
                      y1="145"
                      x2={p.x}
                      y2={p.y}
                      stroke="#ddd8e9"
                    />
                    {i % labelStep === 0 && (
                      <text x={label.x} y={label.y + 5} textAnchor="middle">
                        {i + 1}
                      </text>
                    )}
                  </a>
                );
              })}
              {measured.length >= 2 && (
                <Outline
                  points={measured.map((p) => p.x + "," + p.y).join(" ")}
                  stroke="#6844db"
                  strokeWidth="2"
                  pointerEvents="none"
                  fill={measured.length > 2 ? "#6844db22" : "none"}
                />
              )}
              {measured.map((p) => (
                <a
                  key={p.field}
                  href={tagHref(p.field)}
                  aria-label={"Browse " + p.field + " questions"}
                >
                  <circle cx={p.x} cy={p.y} r="4" fill="#6844db">
                    <title>
                      {p.field + " · " + Math.round(p.rate * 100) + "%"}
                    </title>
                  </circle>
                </a>
              ))}
            </svg>
            <figcaption>
              {tags.length} tags · Outer ring · 100% correct
            </figcaption>
          </figure>
        )}
        <ul>
          {list.map(({ tag: t, index: i }) => (
            <li key={t.field}>
              <a className="back" href={tagHref(t.field)}>
                <strong>
                  {tags.length >= 3 && i + 1 + ". "}
                  {t.field}
                </strong>
              </a>
              <div>
                {t.attempts
                  ? t.correct +
                    " / " +
                    t.attempts +
                    " correct · " +
                    Math.round((100 * t.correct) / t.attempts) +
                    "%"
                  : "No attempts"}
              </div>
              {t.available > 0 ? (
                <>
                  <progress
                    aria-label={t.field + " question coverage"}
                    value={t.seen}
                    max={t.available}
                  />
                  <div>
                    {t.seen} / {t.available} questions practiced ·{" "}
                    {Math.round((100 * t.seen) / t.available)}% complete
                  </div>
                </>
              ) : (
                <div>No current questions</div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SessionTrend({ attempts }: { attempts: Attempt[] }) {
  const sessions = sessionStats(attempts);
  const percent = (s: (typeof sessions)[number]) => (100 * s.credit) / s.count;
  const width = Math.max(340, 70 + sessions.length * 30);
  const x = (i: number) =>
    sessions.length === 1
      ? width / 2
      : 44 + (i * (width - 62)) / (sessions.length - 1);
  const y = (p: number) => 142 - p * 1.2;
  return (
    <section className="panel">
      <h2>Accuracy by session</h2>
      <p>
        Each point is one study session, in order. Accuracy includes partial
        credit.
      </p>
      {!sessions.length ? (
        <p>Answer a question in a new session to start the trend.</p>
      ) : (
        <>
          <div className="trend-scroll">
            <svg
              style={{ minWidth: width }}
              viewBox={`0 0 ${width} 180`}
              role="img"
              aria-label="Average credit by study session, from zero to 100 percent"
            >
              {[0, 50, 100].map((v) => (
                <g key={v}>
                  <line
                    x1="44"
                    x2={width - 16}
                    y1={y(v)}
                    y2={y(v)}
                    stroke="#ddd8e9"
                  />
                  <text x="38" y={y(v) + 4} textAnchor="end">
                    {v}%
                  </text>
                </g>
              ))}
              <polyline
                points={sessions
                  .map((s, i) => x(i) + "," + y(percent(s)))
                  .join(" ")}
                fill="none"
                stroke="#6844db"
                strokeWidth="2"
              />
              {sessions.map((s, i) => (
                <g key={s.id}>
                  <circle cx={x(i)} cy={y(percent(s))} r="4" fill="#6844db" />
                  <text x={x(i)} y="164" textAnchor="middle">
                    {i + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <details>
            <summary>View session scores</summary>
            <ol>
              {sessions.map((s, i) => (
                <li key={s.id}>
                  Session {i + 1} · {Math.round(percent(s))}% · {s.count}{" "}
                  answered
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
      {attempts.some((a) => !a.sessionId) && (
        <p>
          Older attempts still count toward proficiency and coverage. The trend
          starts when session tracking began.
        </p>
      )}
    </section>
  );
}
