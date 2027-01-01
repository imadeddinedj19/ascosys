import { test } from "node:test";
import assert from "node:assert/strict";
import { recoveryClient } from "../src/lib/supabase/recovery";

test("isolated password recovery using the Supabase SDK and simulated Auth responses", async t => {
  const values = new Map([["ordinary-session", "untouched"]]);
  const jar = {
    getAll: () => Array.from(values, ([name, value]) => ({ name, value })),
    set(name: string, value: string, opts: { httpOnly?: boolean; secure?: boolean }) {
      assert.ok(opts.httpOnly && opts.secure);
      if (value) values.set(name, value);
      else values.delete(name);
    },
  };
  const client = () => recoveryClient("https://example.invalid", "fake", jar);
  const user = { id: "fictional", email: "fictional@example.invalid" };
  let updates = 0, logouts = 0, requests = 0;
  let rejectEmail = false;
  const code = "a".repeat(36);
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.host, "example.invalid");
    const body = JSON.parse(String(init.body || "{}"));
    if (url.pathname.endsWith("/recover")) {
      requests++;
      assert.equal(url.searchParams.get("redirect_to"), "https://ascosys.vercel.app/login/reset");
      assert.ok(body.code_challenge);
      return rejectEmail ? Response.json({ code: "user_not_found" }, { status: 400 }) : Response.json({});
    }
    if (url.pathname.endsWith("/token")) {
      assert.ok(body.code_verifier);
      if (body.auth_code !== code) return Response.json({ message: "expired" }, { status: 400 });
      return Response.json({ access_token: "mock", refresh_token: "mock", expires_in: 3600, user });
    }
    if (url.pathname.endsWith("/user")) {
      if (init.method === "PUT") updates++;
      return Response.json(user);
    }
    assert.equal(url.pathname, "/auth/v1/logout");
    assert.equal(url.searchParams.get("scope"), "global");
    logouts++;
    return new Response(null, { status: 204 });
  });
  assert.equal(await client().request("invalid"), "invalid");
  assert.equal(requests, 0);
  assert.equal(await client().verify(code), null);
  rejectEmail = true;
  assert.equal(await client().request(user.email), "sent");
  rejectEmail = false;
  assert.equal(await client().request(user.email), "sent");
  assert.equal(await client().verify("b".repeat(36)), null);
  assert.equal(await client().request(user.email), "sent");
  assert.deepEqual(await client().verify(code), user);
  assert.equal(await client().verify(code), null);
  const pw = "fictional-only";
  assert.equal(await client().change(user.id, "short", "short"), "weak");
  assert.equal(await client().change(user.id, pw, "different"), "weak");
  assert.equal(await client().change("another", pw, pw), "invalid");
  assert.equal(updates, 0);
  assert.equal(await client().change(user.id, pw, pw), "done");
  assert.equal(updates, 1);
  assert.equal(logouts, 1);
  assert.deepEqual(Array.from(values), [["ordinary-session", "untouched"]]);
  assert.equal(await client().change(user.id, pw, pw), "invalid");
});
