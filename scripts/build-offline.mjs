// Build independently of the Pages PWA so a local file never registers its worker.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const icon = await readFile("public/icon.svg", "base64");
const result = await build({
  configFile: false,
  base: "./",
  publicDir: false,
  plugins: [
    react(),
    { name: "offline-icon", transformIndexHtml: {
      order: "pre",
      handler: html => html.replace('href="./icon.svg"', 'href="data:image/svg+xml;base64,' + icon + '"'),
    }},
  ],
  build: {
    write: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});

const { output } = result;
const page = output.find(file => file.fileName === "index.html");
let html = String(page.source);
// Include a copy of Studly’s license when distributing the app as a single file.
const license = await readFile("LICENSE", "utf8");
html = html.replace("</body>", () => '<script type="text/plain" id="studly-license">Copyright © 2026 Athan Clark\n\n' + license + '</script>\n</body>');
for (const file of output) {
  if (file === page) continue;
  const url = "./" + file.fileName;
  const script = file.type === "chunk";
  if (!script && !file.fileName.endsWith(".css")) throw Error("Unembedded asset: " + file.fileName);
  const tag = script ? /<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g : /<link\b[^>]*\bhref="([^"]+)"[^>]*>/g;
  const original = [...html.matchAll(tag)].find(match => match[1] === url);
  if (!original) throw Error("Missing HTML reference for " + url);
  // Callback replacement preserves literal dollar sequences in the compiled code.
  const inline = script
    ? '<script type="module">' + file.code.replace(/<\/script/gi, "<\\/script") + "</script>"
    : "<style>" + String(file.source).replace(/<\/style/gi, "<\\/style") + "</style>";
  html = html.replace(original[0], () => inline);
}

await mkdir("dist-offline", { recursive: true });
await writeFile("dist-offline/studly.html", html);
console.log("Standalone app written to dist-offline/studly.html");
