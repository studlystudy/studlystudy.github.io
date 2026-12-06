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
    element.innerHTML = renderToStaticMarkup(<QuestionChart chart={chart}/>);
    expect(element.querySelector("figcaption")?.textContent).toBe(chart.title);
    expect([...element.querySelectorAll("tbody tr")].map(row =>
      [...row.children].map(cell => cell.textContent)
    )).toEqual(chart.data.map(p => [String(p.x), String(p.y)]));
    expect(element.querySelector("svg")?.outerHTML).not.toContain("NaN");
  }
});
it("rejects categorical x coordinates for numeric plots", () => {
  expect(chartSchema.safeParse({...sample.questions[0].chart, type:"scatter"}).success).toBe(false);
});
