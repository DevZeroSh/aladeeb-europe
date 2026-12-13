import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const target = ".env.local";
const existing = existsSync(target) ? readFileSync(target, "utf8") : "";
const missing = Object.entries({
  DEV_ADMIN_EMAIL: "admin@aladeeb.test",
  DEV_ADMIN_PASSWORD: randomBytes(21).toString("base64url"),
}).filter(
  ([key]) =>
    !process.env[key] &&
    !new RegExp("^\\s*" + key + "\\s*=", "m").test(existing),
);
if (missing.length)
  appendFileSync(
    target,
    "\n" + missing.map(([k, v]) => k + "=" + v).join("\n") + "\n",
    { mode: 0o600 },
  );
console.log(
  "Local sandbox admin configured. Read DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD in .env.local. The first database initialization seeds the account.",
);
