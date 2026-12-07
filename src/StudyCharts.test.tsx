// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TagCharts } from "./StudyCharts";
import type { Pool } from "./model";

const pool: Pool = {
  id: "pool", name: "Pool", theme: 0,
  questions: Array.from("ABCDEFGH", field => ({
    id: field, type: "text", prompt: field, fields: [field], answers: ["yes"], fuzzy: false,
  })),
};

it.each([1, 2, 3, 8])("connects measured radar points with %i attempted tags", count => {
  const attempts = Array.from("ADGBCEFH").slice(0, count).map((field, i) => ({
    id: field, pool: pool.id, question: field, fields: [field], score: i === 0 ? 0 : 1, time: i,
  }));
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(<TagCharts pool={pool} attempts={attempts} />);
  const points = [...root.querySelectorAll("circle")].map(p => p.getAttribute("cx") + "," + p.getAttribute("cy"));
  expect(points).toHaveLength(count);
  const outline = root.querySelector("polygon[stroke-width], polyline");
  if (count === 1) expect(outline).toBeNull();
  else {
    expect(outline?.tagName).toBe(count === 2 ? "polyline" : "polygon");
    expect(outline?.getAttribute("points")).toBe(points.join(" "));
  }
});

it("shows every tag together in a large pool", () => {
  const fields = Array.from({length: 96}, (_, i) => "Tag " + (i + 1));
  const large = {...pool, questions: [{...pool.questions[0], fields}]};
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(<TagCharts pool={large} attempts={[]}/>);
  expect(root.querySelectorAll("svg line")).toHaveLength(96);
  expect(root.querySelectorAll("li")).toHaveLength(96);
  expect(root.querySelectorAll("svg text").length).toBeLessThan(96);
});
