import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  build: { assetsInlineLimit: (path) => path.endsWith(".json") ? false : undefined },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{js,css,html,svg,json,webmanifest}"] },
      manifest: {
        name: "Studly Study",
        short_name: "Studly",
        theme_color: "#6844db",
        background_color: "#f9f8fc",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }],
      },
    }),
  ],
});
