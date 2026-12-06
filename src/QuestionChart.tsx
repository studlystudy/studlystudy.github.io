import { useId } from "react";
import type { ChartSpec } from "./model";

const tick = (n: number) => Number(n.toPrecision(4)).toString();

export function QuestionChart({ chart }: { chart?: ChartSpec }) {
  const titleId = useId();
  if (!chart) return null;
  const { data, type, xLabel, yLabel } = chart;
  const bar = type === "bar";
  const width = bar ? Math.max(400, data.length * 55 + 72) : 400;
  const left = 65,
    right = width - 14,
    top = 12,
    bottom = 174;
  const ys = data.map((p) => p.y);
  const xs = data.map((p) => Number(p.x));
  let low = ys.reduce((a, b) => Math.min(a, b), bar ? 0 : ys[0]);
  let high = ys.reduce((a, b) => Math.max(a, b), bar ? 0 : ys[0]);
  if (high === low) {
    if (bar) high = 1;
    else {
      low -= 1;
      high += 1;
    }
  }
  const first = xs.reduce((a, b) => Math.min(a, b), xs[0]);
  const last = xs.reduce((a, b) => Math.max(a, b), xs[0]);
  const y = (v: number) => bottom - ((v - low) / (high - low)) * (bottom - top);
  const step = (right - left) / data.length;
  const x = (i: number) =>
    bar
      ? left + (i + 0.5) * step
      : first === last
        ? (left + right) / 2
        : left + ((xs[i] - first) / (last - first)) * (right - left);
  return (
    <figure className="question-chart">
      <figcaption id={titleId}>{chart.title}</figcaption>
      <div className="chart-scroll">
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${width} 225`}
          style={{
            minWidth: bar ? Math.min(width, data.length * 48 + 60) : undefined,
          }}
        >
          {[0, 1, 2, 3, 4].map((i) => {
            const value = low + ((high - low) * i) / 4;
            return (
              <g key={i}>
                <line
                  x1={left}
                  x2={right}
                  y1={y(value)}
                  y2={y(value)}
                  stroke="#dad5e4"
                />
                <text x={left - 6} y={y(value) + 4} textAnchor="end">
                  {tick(value)}
                </text>
              </g>
            );
          })}
          <text transform="translate(13 95) rotate(-90)" textAnchor="middle">
            {yLabel}
          </text>
          {type === "line" && (
            <polyline
              points={data.map((p, i) => x(i) + "," + y(p.y)).join(" ")}
              fill="none"
              stroke="#6844db"
              strokeWidth="2"
            />
          )}
          {data.map((p, i) => (
            <g key={i}>
              {bar ? (
                <>
                  <rect
                    x={x(i) - step * 0.32}
                    y={Math.min(y(p.y), y(0))}
                    width={step * 0.64}
                    height={Math.abs(y(p.y) - y(0))}
                    fill="#6844db"
                  />
                  <text x={x(i)} y={195} textAnchor="middle">
                    {String(p.x).length > 8
                      ? String(p.x).slice(0, 7) + "…"
                      : p.x}
                  </text>
                </>
              ) : (
                <circle cx={x(i)} cy={y(p.y)} r="4" fill="#6844db" />
              )}
              <title>{String(p.x) + ", " + p.y}</title>
            </g>
          ))}
          {!bar &&
            (first === last ? [first] : [first, last]).map((v, i) => (
              <text
                key={i}
                x={first === last ? (left + right) / 2 : i ? right : left}
                y="195"
                textAnchor={first === last ? "middle" : i ? "end" : "start"}
              >
                {tick(v)}
              </text>
            ))}
          <text x={(left + right) / 2} y="216" textAnchor="middle">
            {xLabel}
          </text>
        </svg>
      </div>
      <details>
        <summary>View chart data</summary>
        <table>
          <thead>
            <tr>
              <th>{xLabel}</th>
              <th>{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p, i) => (
              <tr key={i}>
                <td>{p.x}</td>
                <td>{p.y}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
