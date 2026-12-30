import test from "node:test";
import assert from "node:assert/strict";
import { contentSecurityPolicy } from "../src/lib/security";
test("React y HMR pueden depurar en desarrollo; producción mantiene eval bloqueado", () => {
  const dev = contentSecurityPolicy(true);
  const prod = contentSecurityPolicy(false);
  assert.match(dev, /script-src [^;]*'unsafe-eval'/);
  assert.match(dev, /connect-src [^;]*ws:\/\/localhost:\*/);
  assert.doesNotMatch(prod, /unsafe-eval|ws:\/\//);
  assert.match(prod, /frame-ancestors 'none'/);
});
