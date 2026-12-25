import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// The bug bounty form posts to /api/bounty, a Worker on the same domain in
// production. To try it here, start workers/bounty/local.mjs and set
// BOUNTY_PROXY=http://127.0.0.1:8788 for `vite` or `vite preview`.
const bountyProxy = process.env.BOUNTY_PROXY ? { "/api/bounty": process.env.BOUNTY_PROXY } : undefined;

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: bountyProxy,
  },
  preview: {
    proxy: bountyProxy,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
