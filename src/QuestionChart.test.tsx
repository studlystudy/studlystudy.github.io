// @vitest-environment jsdom
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QuestionChart } from "./QuestionChart";
import { chartSchema, poolFile } from "./model";
import sample from "../examples/chart-practice.json";

it("round-trips chart definitions and renders the exact source values in the data table", () => {
  const pool = poolFile.parse(sample);
  for (const question of pool.questions) {
    const chart = question.chart!;
    expect(chartSchema.parse(JSON.parse(JSON.stringify(chart)))).toEqual(chart);
    const element = document.createElement("div");
    element.innerHTML = renderToStaticMarkup(<QuestionChart chart={chart} />);
    expect(element.querySelector("figcaption")?.textContent).toBe(chart.title);
    expect(
      [...element.querySelectorAll("tbody tr")].map((row) =>
        [...row.children].map((cell) => cell.textContent),
      ),
    ).toEqual(
      chart.type === "normal"
        ? [
            ["Mean", String(chart.mean)],
            ["Standard deviation", String(chart.standardDeviation)],
            ...(chart.shade
              ? [
                  ["Shaded from", String(chart.shade.from ?? "−∞")],
                  ["Shaded to", String(chart.shade.to ?? "∞")],
                ]
              : []),
          ]
        : chart.type === "box"
          ? chart.data.map((p) =>
              [p.x, p.min, p.q1, p.median, p.q3, p.max].map(String),
            )
          : chart.data.map((p) => [String(p.x), String(p.y)]),
    );
    expect(element.querySelector("svg")?.outerHTML).not.toContain("NaN");
  }
});
it("rejects categorical x coordinates for numeric plots", () => {
  expect(
    chartSchema.safeParse({ ...sample.questions[0].chart, type: "scatter" })
      .success,
  ).toBe(false);
});

it("rejects invalid summaries and pie weights", () => {
  const box = sample.questions.find((q) => q.chart.type === "box")!.chart;
  expect(
    chartSchema.safeParse({ ...box, data: [{ ...box.data![0], median: 100 }] })
      .success,
  ).toBe(false);
  for (const y of [-1, 0])
    expect(
      chartSchema.safeParse({
        type: "pie",
        title: "Votes",
        data: [{ x: "A", y }],
      }).success,
    ).toBe(false);
});
it("renders a single positive pie slice as a full circle", () => {
  const chart = chartSchema.parse({
    type: "pie",
    title: "Votes",
    data: [
      { x: "A", y: 7 },
      { x: "B", y: 0 },
    ],
  });
  expect(renderToStaticMarkup(<QuestionChart chart={chart} />)).toContain(
    "<circle",
  );
});

it("validates normal parameters and supports either shaded tail", () => {
  const spec = {
    type: "normal",
    title: "Scores",
    xLabel: "Score",
    mean: 0,
    standardDeviation: 1,
  };
  expect(chartSchema.safeParse({ ...spec, standardDeviation: 0 }).success).toBe(
    false,
  );
  expect(
    chartSchema.safeParse({ ...spec, shade: { from: 1, to: -1 } }).success,
  ).toBe(false);
  for (const shade of [{ from: 1 }, { to: -1 }]) {
    const chart = chartSchema.parse({ ...spec, shade });
    expect(renderToStaticMarkup(<QuestionChart chart={chart} />)).toContain(
      "<polygon",
    );
  }
});

it("shows original pie values unless the author requests percentages", () => {
  const spec = { type: "pie", title: "Votes", data: [{x: "Yes", y: 27}, {x: "No", y: 28}] };
  for (const showPercentages of [undefined, false, true]) {
    const chart = chartSchema.parse({...spec, showPercentages});
    const element = document.createElement("div");
    element.innerHTML = renderToStaticMarkup(<QuestionChart chart={chart}/>);
    expect(element.querySelector("li")?.textContent).toBe(showPercentages ? "Yes · 49.1%" : "Yes · 27");
    expect(element.querySelector("tbody tr")?.lastElementChild?.textContent).toBe("27");
  }
});

it("labels both shaded cutoffs at their positions on the normal curve", () => {
  const chart = chartSchema.parse({
    type: "normal", title: "Scores", xLabel: "Score", mean: 50, standardDeviation: 4,
    shade: { from: 38, to: 62 },
  });
  const element = document.createElement("div");
  element.innerHTML = renderToStaticMarkup(<QuestionChart chart={chart} />);
  for (const [value, x] of [["38", "81"], ["62", "339"]]) {
    expect(element.querySelector(`svg text[x="${x}"]`)?.textContent).toBe(value);
  }
});
