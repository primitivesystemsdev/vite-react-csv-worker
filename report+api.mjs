import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { downloadNovember } from "./web/download.mjs";

const run = promisify(execFile);
const cwd = resolve("first-export");
let saving;

function reply(status, code = 200, rows) {
  return Response.json({ status, rows }, {
    status: code,
    headers: { "Cache-Control": "no-store" },
  });
}

async function report(request, save) {
  if (process.env.NODE_ENV !== "development" || process.env.LOCAL_EXPORT !== "1") {
    return reply("disabled", 404);
  }
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)) {
    return reply("disabled", 404);
  }
  if (save && request.headers.get("x-save-export") !== "november") {
    return reply("invalid", 400);
  }

  // The worker and the CSV reader must look at the same queue.
  if (cwd !== resolve(import.meta.dirname, "first-export")) return reply("setup", 503);
  if (!existsSync(resolve(cwd, "worker.mjs"))) return reply("setup", 503);
  if (save && saving) return reply("unknown", 409);

  // A retry must use the original request ID and month.
  const args = save ? ["request", "november", "2026-11"] : ["status", "november"];
  try {
    if (!save && saving) {
      // A refresh can beat database creation. Even a failed writer may have
      // committed, so wait for it to exit and ask SQLite for a fresh receipt.
      await saving.catch(() => {});
    } else if (!save && !existsSync(resolve(cwd, "first-export.sqlite"))) {
      return reply("empty");
    }
    const task = run(process.execPath, ["worker.mjs", ...args], {
      cwd, env: {}, timeout: 10000, maxBuffer: 8192,
    });
    if (save) saving = task;
    const { stdout } = await task;
    const result = JSON.parse(stdout);
    if (result.id === "november" && result.month === "2026-11") {
      if (result.status === "pending") return reply("pending", 202);
      // A different CSV can have the same row count. Check the saved bytes
      // before showing Ready, then verify them again at download time.
      if (result.status === "succeeded" && result.rows === 100_000 && downloadNovember()) {
        return reply("succeeded", 200, result.rows);
      }
    }
  } catch {
    // A missing reply can mean the request was already saved.
  } finally {
    if (save) saving = undefined;
  }
  return reply("unknown", 503);
}

export function GET(request) {
  return report(request, false);
}

export function POST(request) {
  return report(request, true);
}
