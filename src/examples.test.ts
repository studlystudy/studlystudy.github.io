import { expect, it } from "vitest";
import { examples } from "./examples";
import { poolFile } from "./model";

const files = import.meta.glob("../examples/**/*.json", {
  eager: true,
  import: "default",
});

it("lists each example as a downloadable, importable pool", () => {
  expect(examples.map((entry) => entry.filename).sort()).toEqual(
    Object.keys(files).map((path) => path.slice("../examples/".length)).sort(),
  );
  for (const { filename, url } of examples) {
    expect(url).toBeTruthy();
    expect(() => poolFile.parse(files["../examples/" + filename]), filename).not.toThrow();
  }
});
