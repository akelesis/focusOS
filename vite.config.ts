import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["focusos.svg"],
      manifest: {
        name: "FocusOS",
        short_name: "FocusOS",
        description: "Copiloto executivo para foco e proxima acao.",
        theme_color: "#f9f9f9",
        background_color: "#f9f9f9",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/focusos.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico}"]
      }
    })
  ]
});
