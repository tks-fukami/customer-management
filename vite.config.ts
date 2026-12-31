import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  // WindowsはWebView2(Chromium)、MacはWKWebView(Safari)で動く
  build: { target: ["chrome105", "safari16"] },
});
