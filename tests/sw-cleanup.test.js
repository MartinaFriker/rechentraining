// All apps share one web address, and with it one cache storage: cleaning up must
// remove this app's old versions only, never the offline files of another app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8").replace(/^import .*$/m, "const SNIPPET_TEXTS = {};");

async function cachesAfterActivate(names) {
  const left = new Set(names);
  const handlers = {};
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    clients: { claim: async () => {} },
    location: { origin: "https://example.test" },
  };
  const caches = { keys: async () => [...left], delete: async (k) => left.delete(k) };
  vm.runInNewContext(source, { self, caches, URL, setTimeout });
  let work;
  handlers.activate({ waitUntil: (p) => { work = p; } });
  await work;
  return [...left];
}

test("activating removes old versions of this app only", async () => {
  const version = source.match(/VERSION = ["'](v\d+)["']/)[1];
  const keep = ["rechentraining-app-" + version, "rechentraining-libs", "other-app-v1", "gg-shell-v19"];
  assert.deepEqual(await cachesAfterActivate(["rechentraining-app-v0", ...keep]), keep);
});
