// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TagCharts } from "./StudyCharts";
import type { Pool } from "./model";

const pool: Pool = {
  id: "pool",
  name: "Pool",
  theme: 0,
  questions: Array.from("ABCDEFGH", (field) => ({
    id: field,
    type: "text",
    prompt: field,
    fields: [field],
    answers: ["yes"],
    fuzzy: false,
  })),
};

it.each([1, 2, 3, 8])(
  "connects measured radar points with %i attempted tags",
  (count) => {
    const attempts = Array.from("ADGBCEFH")
      .slice(0, count)
      .map((field, i) => ({
        id: field,
        pool: pool.id,
        question: field,
        fields: [field],
        score: i === 0 ? 0 : 1,
        time: i,
      }));
    const root = document.createElement("div");
    root.innerHTML = renderToStaticMarkup(
      <TagCharts pool={pool} attempts={attempts} />,
    );
    const points = [...root.querySelectorAll("circle")].map(
      (p) => p.getAttribute("cx") + "," + p.getAttribute("cy"),
    );
    expect(points).toHaveLength(count);
    const outline = root.querySelector("polygon[stroke-width], polyline");
    if (count === 1) expect(outline).toBeNull();
    else {
      expect(outline?.tagName).toBe(count === 2 ? "polyline" : "polygon");
      expect(outline?.getAttribute("points")).toBe(points.join(" "));
    }
  },
);

it("shows every tag together in a large pool", () => {
  const fields = Array.from({ length: 96 }, (_, i) => "Tag " + (i + 1));
  const large = { ...pool, questions: [{ ...pool.questions[0], fields }] };
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <TagCharts pool={large} attempts={[]} />,
  );
  expect(root.querySelectorAll("svg line")).toHaveLength(96);
  expect(root.querySelectorAll("li")).toHaveLength(96);
  expect(root.querySelectorAll("svg text").length).toBeLessThan(96);
});

it.each(["least", "most"] as const)(
  "sorts by %s complete using distinct questions and retains radar numbers",
  (sort) => {
    const custom = {
      ...pool,
      questions: pool.questions
        .slice(0, 3)
        .map((q, i) => ({ ...q, fields: i === 1 ? ["A", "B"] : q.fields })),
    };
    const attempts = ["A", "A", "C", "removed"].map((field, i) => ({
      id: String(i),
      pool: pool.id,
      question: field,
      fields: [field],
      score: 0,
      time: i,
    }));
    const root = document.createElement("div");
    root.innerHTML = renderToStaticMarkup(
      <TagCharts pool={custom} attempts={attempts} sort={sort} />,
    );
    expect(
      [...root.querySelectorAll("li strong")].map((el) => el.textContent),
    ).toEqual(
      sort === "least"
        ? ["2. B", "1. A", "3. C", "4. removed"]
        : ["3. C", "1. A", "2. B", "4. removed"],
    );
  },
);

it.each(["least-competent","most-competent"] as const)("orders %s by attempt outcomes and puts unseen tags last",sort=>{
  const custom={...pool,questions:pool.questions.slice(0,4)};
  const attempts=["A","A","B","C","C"].map((field,i)=>({id:String(i),pool:pool.id,question:field,fields:[field],score:[1,.5,1,0,0][i],time:i}));
  const root=document.createElement("div");
  root.innerHTML=renderToStaticMarkup(<TagCharts pool={custom} attempts={attempts} sort={sort}/>);
  expect([...root.querySelectorAll("li strong")].map(el=>el.textContent)).toEqual(
    sort==="least-competent"?["3. C","1. A","2. B","4. D"]:["2. B","1. A","3. C","4. D"]);
});
