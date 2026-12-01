import { cp, mkdir, rm } from "node:fs/promises";

const project = new URL("../", import.meta.url);
const dist = new URL("dist/", project);

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await Promise.all(
  ["index.html", "src", "assets"].map(path =>
    cp(new URL(path, project), new URL(path, dist), { recursive: true }),
  ),
);
