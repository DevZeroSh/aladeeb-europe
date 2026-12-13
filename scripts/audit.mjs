import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { setTimeout as delay } from "node:timers/promises";
import { writeFile } from "node:fs/promises";
const port = 3227;
const base = "http://127.0.0.1:" + port;
const devtools = 9338;
const require = createRequire(import.meta.url);
if (
  await fetch(base).then(
    () => true,
    () => false,
  )
)
  throw Error("Audit port in use");
const server = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  {
    stdio: "inherit",
    windowsHide: true,
    env: { ...process.env, LOCAL_DB_PATH: ".local/audit.sqlite" },
  },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    await delay(300);
    if (
      await fetch(base + "/api/shipping").then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
  }
  browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--remote-debugging-port=" + devtools,
      "--remote-debugging-address=127.0.0.1",
    ],
  });
  const results = [];
  for (const path of [
    "/en",
    "/ar",
    "/en/shop",
    "/en/product/turkish-cardamom-500g",
  ]) {
    const { lhr } = await lighthouse(base + path, {
      port: devtools,
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "seo", "best-practices"],
    });
    const scores = Object.fromEntries(
      Object.entries(lhr.categories).map(([key, v]) => [
        key,
        Math.round(v.score * 100),
      ]),
    );
    const issues = Object.values(lhr.audits)
      .filter((a) => a.score !== null && a.score < 0.9)
      .map((a) => a.id);
    const metrics = Object.fromEntries(
      [
        "first-contentful-paint",
        "largest-contentful-paint",
        "total-blocking-time",
        "cumulative-layout-shift",
      ].map((k) => [k, lhr.audits[k].displayValue]),
    );
    await writeFile(
      ".local/metrics" + path.replaceAll("/", "-") + ".json",
      JSON.stringify(
        [
          "layout-shifts",
          "largest-contentful-paint-element",
          "label-content-name-mismatch",
          "image-redundant-alt",
          "network-requests",
        ].map((k) => lhr.audits[k]?.details),
      ),
    );
    results.push({
      path,
      version: lhr.lighthouseVersion,
      scores,
      metrics,
      issues,
    });
    console.log(results.at(-1));
    await writeFile("docs/lighthouse.json", JSON.stringify(results, null, 2));
  }
} finally {
  await browser?.close();
  server.kill();
}
