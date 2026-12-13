import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { FullConfig } from "@playwright/test";
export default async function setup(config: FullConfig) {
  const url = new URL(config.projects[0].use.baseURL!);
  const env = {
    ...process.env,
    LOCAL_DB_PATH: join(
      tmpdir(),
      "aladeeb-e2e-" + randomUUID(),
      "store.sqlite",
    ),
    DEV_ADMIN_EMAIL: "admin@example.test",
    DEV_ADMIN_PASSWORD: randomUUID(),
    ERP_API_KEY: "",
    ERP_WEBHOOK_SECRET: "",
    MOCK_WEBHOOK_SECRET: "",
    SECURE_COOKIES: "false",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  process.env.ALADEEB_TEST_PASSWORD = env.DEV_ADMIN_PASSWORD;
  if (
    await fetch(url).then(
      () => true,
      () => false,
    )
  )
    throw Error("Test port in use");
  const child = spawn(
    process.execPath,
    [
      createRequire(join(process.cwd(), "package.json")).resolve(
        "next/dist/bin/next",
      ),
      "start",
      "-H",
      url.hostname,
      "-p",
      url.port,
    ],
    { env, windowsHide: true, stdio: "inherit" },
  );
  const shutdown = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  };
  for (let i = 0; i < 120; i++) {
    await delay(250);
    if (child.exitCode !== null) throw Error("Test server exited");
    if (
      await fetch(new URL("/api/shipping", url)).then(
        (r) => r.ok,
        () => false,
      )
    )
      return shutdown;
  }
  await shutdown();
  throw Error("Test server did not start");
}
