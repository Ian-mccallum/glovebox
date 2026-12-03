import { defineConfig } from "astro/config";
import node from "@astrojs/node";

export default defineConfig({
  output: "static",
  adapter: node({ mode: "standalone", bodySizeLimit: 16 * 1024 }),
  session: false,
  devToolbar: { enabled: false },
  vite: { server: { strictPort: true } },
  server: { host: "127.0.0.1" },
});
