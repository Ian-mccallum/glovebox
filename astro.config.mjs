import { defineConfig } from "astro/config";
import node from "@astrojs/node";

export default defineConfig({
  output: "static",
  adapter: node({ mode: "standalone", bodySizeLimit: 16 * 1024 }),
  session: false,
  server: { host: "127.0.0.1" },
});
