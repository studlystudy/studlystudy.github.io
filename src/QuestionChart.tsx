import { useId } from "react";
import type { ChartSpec } from "./model";

const tick = (n: number) => Number(n.toPrecision(4)).toString();

export function QuestionChart({ chart }: { chart?: ChartSpec }) {
  const titleId = useId();
  if (!chart) return null;
  const box = chart.type === "box";
  const headers =
    chart.type === "normal"
      ? ["Parameter", "Value"]
      : box
        ? [chart.xLabel, "Min", "Q1", "Median", "Q3", "Max"]
        : chart.type === "pie"
          ? ["Category", "Value"]
          : [chart.xLabel, chart.yLabel];
  const rows =
    chart.type === "normal"
      ? [
          ["Mean", chart.mean],
          ["Standard deviation", chart.standardDeviation],
          ...(chart.shade
            ? [
                ["Shaded from", chart.shade.from ?? "−∞"],
                ["Shaded to", chart.shade.to ?? "∞"],
              ]
            : []),
        ]
      : box
        ? chart.data.map((p) => [p.x, p.min, p.q1, p.median, p.q3, p.max])
        : chart.data.map((p) => [p.x, p.y]);
  return (
    <figure className="question-chart">
      <figcaption id={titleId}>{chart.title}</figcaption>
      {chart.type === "normal" ? (
        <Normal chart={chart} titleId={titleId} />
      ) : chart.type === "pie" ? (
        <Pie chart={chart} titleId={titleId} />
      ) : chart.type === "box" ? (
        <Boxes chart={chart} titleId={titleId} />
      ) : (
        <Cartesian chart={chart} titleId={titleId} />
      )}
      <details>
        <summary>View chart data</summary>
        <table>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

type PlotProps<C> = { chart: C; titleId: string };
function Cartesian({
  chart,
  titleId,
}: PlotProps<Exclude<ChartSpec, { type: "pie" | "box" | "normal" }>>) {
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
                  {String(p.x).length > 8 ? String(p.x).slice(0, 7) + "…" : p.x}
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
  );
}

function Boxes({
  chart,
  titleId,
}: PlotProps<Extract<ChartSpec, { type: "box" }>>) {
  const low = chart.data.reduce((a, p) => Math.min(a, p.min), Infinity);
  const high = chart.data.reduce((a, p) => Math.max(a, p.max), -Infinity);
  // Normalize before subtracting so opposite-sign extremes cannot overflow.
  const scale = Math.max(Math.abs(low), Math.abs(high)) || 1;
  const left = 32,
    right = 368;
  const pos = (v: number) =>
    high === low
      ? 200
      : left +
        ((v / scale - low / scale) / (high / scale - low / scale)) *
          (right - left);
  return (
    <div className="box-series" role="group" aria-labelledby={titleId}>
      {chart.data.map((p, i) => (
        <div key={i}>
          <strong>
            {chart.xLabel} · {p.x}
          </strong>
          <svg role="img" aria-label={p.x + " box plot"} viewBox="0 0 400 66">
            <g stroke="#513994" strokeWidth="2">
              <line x1={pos(p.min)} x2={pos(p.max)} y1="22" y2="22" />
              {[p.min, p.max].map((v, j) => (
                <line key={j} x1={pos(v)} x2={pos(v)} y1="13" y2="31" />
              ))}
              <rect
                x={pos(p.q1)}
                y="8"
                width={pos(p.q3) - pos(p.q1)}
                height="28"
                fill="#ded2f6"
              />
              <line
                x1={pos(p.median)}
                x2={pos(p.median)}
                y1="8"
                y2="36"
                stroke="#29213f"
                strokeWidth="3"
              />
            </g>
            <line x1={left} x2={right} y1="44" y2="44" stroke="#bfb8ce" />
            {(low === high ? [low] : [low, low / 2 + high / 2, high]).map(
              (v, j) => (
                <text key={j} x={pos(v)} y="60" textAnchor="middle">
                  {tick(v)}
                </text>
              ),
            )}
          </svg>
        </div>
      ))}
      <div>{chart.yLabel}</div>
    </div>
  );
}

function Pie({
  chart,
  titleId,
}: PlotProps<Extract<ChartSpec, { type: "pie" }>>) {
  const largest = chart.data.reduce((m, p) => Math.max(m, p.y), 0);
  const total = chart.data.reduce((sum, p) => sum + p.y / largest, 0);
  let angle = -Math.PI / 2;
  const slices = chart.data.map((p, i) => {
    const share = p.y / largest / total;
    const start = angle;
    angle += share * 2 * Math.PI;
    const point = (a: number) =>
      [100 + 90 * Math.cos(a), 100 + 90 * Math.sin(a)].join(" ");
    return {
      ...p,
      share,
      color: `hsl(${(265 + i * 137.5) % 360} 53% 45%)`,
      path: `M100 100 L${point(start)} A90 90 0 ${share > 0.5 ? 1 : 0} 1 ${point(angle)} Z`,
    };
  });
  return (
    <div className="pie-layout">
      <svg role="img" aria-labelledby={titleId} viewBox="0 0 200 200">
        {slices
          .filter((s) => s.share > 0)
          .map((s, i) => (
            <g key={i} fill={s.color}>
              <title>{s.x + " · " + s.y}</title>
              {s.share === 1 ? (
                <circle cx="100" cy="100" r="90" />
              ) : (
                <path d={s.path} stroke="white" strokeWidth="1" />
              )}
            </g>
          ))}
      </svg>
      <ul>
        {slices.map((s, i) => (
          <li key={i}>
            <i aria-hidden="true" style={{ background: s.color }} />
            {s.x} · {chart.showPercentages ? Number((100 * s.share).toFixed(1)) + "%" : s.y}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Normal({
  chart,
  titleId,
}: PlotProps<Extract<ChartSpec, { type: "normal" }>>) {
  const { mean, standardDeviation, shade } = chart;
  // Plot in standard deviations to preserve the bell shape at any scale.
  const x = (z: number) => 210 + 43 * z;
  const base = 157;
  const y = (z: number) => base - 126 * Math.exp(-0.5 * z * z);
  function curve(from: number, to: number) {
    return Array.from({ length: 129 }, (_, i) => {
      const z = from + ((to - from) * i) / 128;
      return x(z) + "," + y(z);
    }).join(" ");
  }
  const from =
    shade?.from === undefined
      ? -4
      : Math.max(-4, (shade.from - mean) / standardDeviation);
  const to =
    shade?.to === undefined
      ? 4
      : Math.min(4, (shade.to - mean) / standardDeviation);
  const boundaries = [shade?.from, shade?.to].flatMap((value) => {
    if (value === undefined) return [];
    const z = (value - mean) / standardDeviation;
    return z >= -4 && z <= 4 ? [{ value, z }] : [];
  });
  return (
    <div className="chart-scroll">
      <svg role="img" aria-labelledby={titleId} viewBox="0 0 420 215">
        <desc>
          Normal density curve with mean {mean} and standard deviation{" "}
          {standardDeviation}.
        </desc>
        {shade && from < to && (
          <polygon
            points={
              x(from) +
              "," +
              base +
              " " +
              curve(from, to) +
              " " +
              x(to) +
              "," +
              base
            }
            fill="#c6b4f0"
          />
        )}
        <line x1={x(-4)} x2={x(4)} y1={base} y2={base} stroke="#777184" />
        <line
          x1={x(0)}
          x2={x(0)}
          y1={y(0)}
          y2={base}
          stroke="#777184"
          strokeDasharray="3 4"
        />
        <polyline
          points={curve(-4, 4)}
          fill="none"
          stroke="#6844db"
          strokeWidth="2.5"
        />
        {shade && from < to && (
          <line x1={x(from)} x2={x(to)} y1={base} y2={base}
            stroke="#513497" strokeWidth="3" />
        )}
        {boundaries.map(({ value, z }, index) => {
          const labelY = base - (index === 0 ? 22 : 44);
          return (
            <g key={index}>
              <line x1={x(z)} x2={x(z)} y1={labelY + 3} y2={base}
                stroke="#513497" strokeDasharray="3 2" />
              <text x={x(z)} y={labelY} textAnchor="middle" stroke="white"
                strokeWidth="3" paintOrder="stroke">{value}</text>
            </g>
          );
        })}
        {[-4, -2, 0, 2, 4].map((z) => (
          <g key={z}>
            <line
              x1={x(z)}
              x2={x(z)}
              y1={base}
              y2={base + 4}
              stroke="#777184"
            />
            <text x={x(z)} y="177" textAnchor="middle">
              {tick(mean + z * standardDeviation)}
            </text>
          </g>
        ))}
        <text x="210" y="201" textAnchor="middle">
          {chart.xLabel}
        </text>
        <text transform="translate(16 92) rotate(-90)" textAnchor="middle">
          Density
        </text>
      </svg>
    </div>
  );
}
