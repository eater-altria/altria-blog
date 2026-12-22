import assert from "node:assert/strict";
import test from "node:test";
import { sameOrigin } from "./origin.ts";
import { dispatch, ToolError, versions } from "./protocol.ts";

const tools = {
  list: () => [{ name: "read_post" }],
  async call(name: string, args: Record<string, unknown>) {
    if (name === "read_post") return args;
    if (name === "private") throw new Error("internal details");
    throw new ToolError("denied");
  },
};

const request = (method: string, params: unknown = {}) =>
  dispatch({ jsonrpc: "2.0", id: 0, method, params }, tools).then(r => r.json());

test("initialize negotiates the version and advertises only tools", async () => {
  for (const version of [...versions, "unknown"]) {
    const { id, result } = await request("initialize", { protocolVersion: version });
    assert.equal(id, 0);
    assert.equal(result.protocolVersion, version === "unknown" ? versions[0] : version);
    assert.deepEqual(result.capabilities, { tools: {} });
  }
  assert.deepEqual((await request("ping")).result, {});
  assert.deepEqual((await request("tools/list")).result.tools, tools.list());
});

test("notifications have no response body and cannot trigger writes", async () => {
  for (const method of ["notifications/initialized", "tools/call"]) {
    let called = false;
    const response = await dispatch({ jsonrpc: "2.0", method, params: { name: "publish_post" } },
      { ...tools, async call() { called = true; } });
    assert.equal(response.status, 202);
    assert.equal(await response.text(), "");
    assert.equal(called, false);
  }
});

test("invalid messages, unsupported methods and malformed arguments are rejected", async () => {
  assert.equal((await dispatch([], tools)).status, 400);
  assert.equal((await request("unknown")).error.code, -32601);
  assert.equal((await request("tools/call", { name: "read_post", arguments: [] })).error.code, -32602);
  assert.equal((await request("initialize", null)).error.code, -32602);
});

test("tool errors are visible but unexpected server errors stay private", async () => {
  const call = (name: string) => request("tools/call", { name, arguments: { slug: "a" } });
  assert.deepEqual(JSON.parse((await call("read_post")).result.content[0].text), { slug: "a" });
  assert.equal((await call("denied")).result.isError, true);
  assert.deepEqual((await call("private")).error, { code: -32603, message: "Internal error" });
});

test("origin validation accepts the original loopback host but rejects cross-origin requests", () => {
  const local = (origin: string) => new Request("http://localhost:3000/mcp", {
    headers: { host: "127.0.0.1:3000", origin },
  });
  assert.equal(sameOrigin(local("http://127.0.0.1:3000")), true);
  assert.equal(sameOrigin(local("http://127.0.0.1:3001")), false);
  assert.equal(sameOrigin(local("https://other.example")), false);
  assert.equal(sameOrigin(local("null")), false);
});
