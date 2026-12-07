import { useState } from "react";
import type { Pool, Attempt } from "./model";
import { poolTagStats, sessionStats } from "./statistics";

export function TagCharts({
  pool,
  attempts,
}: {
  pool: Pool;
  attempts: Attempt[];
}) {
  const tags = poolTagStats(pool, attempts);
  const [page, setPage] = useState(0);
  if (!tags.length)
    return <p>This pool has no tagged questions or attempts yet.</p>;
  const pages = Math.ceil(tags.length / 8);
  const current = Math.min(page, pages - 1);
  const start = Math.floor((current * tags.length) / pages);
  const group = tags.slice(
    start,
    Math.floor(((current + 1) * tags.length) / pages),
  );
  const point = (i: number, r: number) => {
    const angle = (2 * Math.PI * i) / group.length - Math.PI / 2;
    return { x: 150 + r * Math.cos(angle), y: 145 + r * Math.sin(angle) };
  };
  const coords = (i: number, r: number) => {
    const p = point(i, r);
    return p.x + "," + p.y;
  };
  const measured = group.flatMap((tag, i) => {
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
      {pages > 1 && (
        <div className="actions">
          <button
            className="btn outline"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            Previous tags
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            className="btn outline"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Next tags
          </button>
        </div>
      )}
      <div className="tag-layout">
        {group.length >= 3 && (
          <figure>
            <svg
              viewBox="0 0 300 290"
              role="img"
              aria-label="Tag accuracy radar. The center is zero percent and the outer ring is 100 percent. Values and tag names are listed below."
            >
              {[0.25, 0.5, 0.75, 1].map((r) => (
                <polygon
                  key={r}
                  points={group.map((_, i) => coords(i, r * 105)).join(" ")}
                  fill="none"
                  stroke="#ddd8e9"
                />
              ))}
              {group.map((t, i) => {
                const p = point(i, 105),
                  label = point(i, 124);
                return (
                  <g key={t.field}>
                    <line
                      x1="150"
                      y1="145"
                      x2={p.x}
                      y2={p.y}
                      stroke="#ddd8e9"
                    />
                    <text x={label.x} y={label.y + 5} textAnchor="middle">
                      {start + i + 1}
                    </text>
                  </g>
                );
              })}
              {measured.length >= 2 && (
                <Outline
                  points={measured.map(p => p.x + "," + p.y).join(" ")}
                  stroke="#6844db"
                  strokeWidth="2"
                  fill={measured.length > 2 ? "#6844db22" : "none"}
                />
              )}
              {measured.map(p => (
                <circle key={p.field} cx={p.x} cy={p.y} r="4" fill="#6844db">
                  <title>{p.field + " · " + Math.round(p.rate * 100) + "%"}</title>
                </circle>
              ))}
            </svg>
            <figcaption>Outer ring · 100% correct</figcaption>
          </figure>
        )}
        <ul>
          {group.map((t, i) => (
            <li key={t.field}>
              <strong>
                {group.length >= 3 && start + i + 1 + ". "}
                {t.field}
              </strong>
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
                    {t.seen} / {t.available} questions practiced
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
