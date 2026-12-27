import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
const run = spawnSync(
  process.execPath,
  ["node_modules/nuxt/bin/nuxt.mjs", "generate"],
  {
    stdio: "inherit",
    env: { ...process.env, TRIP_PAGES: "1", TRIP_BENCH_CSR: "0" },
  },
);
if (run.status !== 0) process.exit(run.status ?? 1);
await writeFile(".output/public/.nojekyll", "");
