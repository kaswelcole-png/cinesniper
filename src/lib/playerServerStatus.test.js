import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { checkPlayerServer, getCachedPlayerServerStatus } from "./playerServerStatus.js";

test("checks a server host once and shares an in-flight check", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
  };

  try {
    const url = `https://${randomUUID()}.example/movie/1`;
    const first = checkPlayerServer(url);
    const second = checkPlayerServer(url.replace("/movie/1", "/movie/2"));

    assert.strictEqual(first, second);
    assert.equal(getCachedPlayerServerStatus(url), "checking");
    assert.equal(await first, "online");
    assert.equal(await checkPlayerServer(url.replace("/movie/1", "/tv/2/1/1")), "online");
    assert.equal(getCachedPlayerServerStatus(url), "online");
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("caches an offline result instead of probing the host again", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("offline");
  };

  try {
    const url = `https://${randomUUID()}.example/movie/1`;
    assert.equal(await checkPlayerServer(url), "offline");
    assert.equal(await checkPlayerServer(url.replace("/movie/1", "/movie/2")), "offline");
    assert.equal(getCachedPlayerServerStatus(url), "offline");
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
