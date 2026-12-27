import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
const servers = [];
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const records = [];
const env = {
  browser: browser.version(),
  node: process.version,
  viewport: "1366x840",
  dpr: 1,
  network: "localhost, no throttling",
  runs: 5,
};
try {
  for (const [dir, port] of [
    [".output", 4192],
    [".tmp/csr", 4193],
  ]) {
    const child = spawn(process.execPath, [dir + "/server/index.mjs"], {
      windowsHide: true,
      env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
    });
    servers.push(child);
    for (let i = 0; i < 50; i++) {
      if (child.exitCode !== null) throw Error(dir + " 실행 실패");
      try {
        const r = await fetch("http://127.0.0.1:" + port);
        if (r.ok) break;
      } catch {}
      await pause(100);
    }
  }
  for (let run = 0; run < env.runs; run++) {
    for (const mode of run % 2 ? ["CSR", "SSR"] : ["SSR", "CSR"]) {
      const context = await browser.newContext({
        viewport: { width: 1366, height: 840 },
        locale: "ko-KR",
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.measurements = [];
        new PerformanceObserver((list) => {
          for (const item of list.getEntries())
            window.measurements.push([
              Math.round(item.startTime),
              item.element?.tagName,
            ]);
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      const r = await page.goto(
        "http://127.0.0.1:" + (mode === "CSR" ? 4193 : 4192),
      );
      const html = (await r.text()).split('<script type="application/json"')[0];
      assert.equal(html.includes("경복궁"), mode === "SSR");
      await page.waitForFunction(
        () => performance.getEntriesByName("trip-map-ready").length > 0,
        null,
        { timeout: 10000 },
      );
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      const values = await page.evaluate(() => {
        const mark = (n) =>
          Math.round(performance.getEntriesByName(n)[0].startTime);
        return {
          fcp: mark("first-contentful-paint"),
          lcp: window.measurements.at(-1)[0],
          element: window.measurements.at(-1)[1],
          mounted: mark("trip-interactive"),
          map: mark("trip-map-ready"),
        };
      });
      records.push({ mode, run: run + 1, ...values });
      if (run === 0 && mode === "SSR") {
        await page.screenshot({ path: "docs/desktop.png" });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: "docs/mobile.png" });
      }
      await context.close();
    }
  }
  const median = {};
  for (const mode of ["SSR", "CSR"])
    median[mode] = Object.fromEntries(
      ["fcp", "lcp", "mounted", "map"].map((k) => [
        k,
        records
          .filter((r) => r.mode === mode)
          .map((r) => r[k])
          .sort((a, b) => a - b)[2],
      ]),
    );
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await mobile.goto("http://127.0.0.1:4192");
  await mobile.waitForFunction(
    () => performance.getEntriesByName("trip-interactive").length > 0,
  );
  const resources = () =>
    mobile.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter(
          (e) =>
            e.name.endsWith("seoul.webp") ||
            (e.name.endsWith(".js") && e.decodedBodySize > 900000),
        )
        .map((e) => [e.name.split("/").at(-1), e.decodedBodySize]),
    );
  await mobile.waitForTimeout(1000);
  const before = await resources();
  await mobile.getByRole("button", { name: "지도 보기" }).click();
  await mobile.waitForFunction(
    () => performance.getEntriesByName("trip-map-ready").length > 0,
  );
  const after = await resources();
  assert.deepEqual(before, []);
  assert.ok(
    after.some(([s]) => s.endsWith(".js")) &&
      after.some(([s]) => s.endsWith(".webp")),
  );
  const results = { env, median, records, mobile: { before, after } };
  await mkdir("docs", { recursive: true });
  await writeFile(
    "docs/benchmark.json",
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log({ median, before, after });
} finally {
  for (const server of servers) server.kill();
  await browser.close();
}
