import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  // Bind the dev server to all network interfaces so it's reachable
  // from other devices on the LAN (e.g. a phone) for multiplayer
  // testing. Equivalent to `vite --host`.
  server: {
    host: true,
  },
  // Multi-page build: the main app plus standalone game pages served
  // at /platformer/, /space/, /big2/, /treasure/, /lumibug/ and /boxing/ (deploying
  // to .../vite-project/platformer/ and so on).
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        platformer: fileURLToPath(
          new URL("./platformer/index.html", import.meta.url),
        ),
        space: fileURLToPath(new URL("./space/index.html", import.meta.url)),
        big2: fileURLToPath(new URL("./big2/index.html", import.meta.url)),
        treasure: fileURLToPath(
          new URL("./treasure/index.html", import.meta.url),
        ),
        lumibug: fileURLToPath(new URL("./lumibug/index.html", import.meta.url)),
        boxing: fileURLToPath(new URL("./boxing/index.html", import.meta.url)),
      },
    },
  },
  plugins: [
    react({
      include: "**/*.jsx",
    }),
  ],
  css: {
    preprocessorOptions: {
      scss: {
        api: "modern-compiler", // or "modern"
      },
    },
  },
});
