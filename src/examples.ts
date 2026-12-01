// Vite emits a downloadable asset for every pool, including small examples.
const assets = import.meta.glob<string>("../examples/**/*.json", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

export const examples = Object.entries(assets)
  .map(([path, url]) => ({
    filename: path.slice("../examples/".length),
    url,
  }))
  .sort((a, b) => a.filename.localeCompare(b.filename));
