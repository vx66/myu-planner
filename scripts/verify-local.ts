import EmbeddedPostgres from "embedded-postgres";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
async function freePort() {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No port");
  const port = address.port;
  await new Promise<void>((r) => server.close(() => r()));
  return port;
}
async function run(script: string, args: string[], env: NodeJS.ProcessEnv) {
  const p = spawn(process.execPath, [script, ...args], {
    stdio: "inherit",
    env,
  });
  const code = await new Promise<number | null>((r) => p.on("exit", r));
  if (code !== 0) throw new Error(`Falló ${path.basename(script)} (${code})`);
}
async function main() {
  const port = await freePort(),
    http = await freePort();
  const password = randomBytes(24).toString("hex");
  const dbName = "myu_test";
  const directory = path.resolve(
    ".test-runtime",
    randomBytes(6).toString("hex"),
  );
  const testRoot = path.resolve(".test-runtime") + path.sep;
  if (!directory.startsWith(testRoot))
    throw new Error("La base temporal debe estar dentro de .test-runtime");
  await mkdir(directory, { recursive: true });
  const pg = new EmbeddedPostgres({
    databaseDir: path.join(directory, "db"),
    user: "myutest",
    password,
    port,
    persistent: false,
    initdbFlags: ["--locale=C", "--encoding=UTF8"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {},
    onError: () => {},
  });
  let server: ReturnType<typeof spawn> | undefined;
  const env = {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    DATABASE_URL: `postgresql://myutest:${password}@127.0.0.1:${port}/${dbName}`,
    APP_URL: `http://127.0.0.1:${http}`,
    TEST_URL: `http://127.0.0.1:${http}`,
    TEST_PASSWORD: password,
    SEED_USER1_USERNAME: "testmyu",
    SEED_USER1_NAME: "Test Myu",
    SEED_USER1_PASSWORD: password,
    SEED_USER2_USERNAME: "testxergno",
    SEED_USER2_NAME: "Test Xergno",
    SEED_USER2_PASSWORD: password,
  };
  try {
    console.log("Inicializando PostgreSQL temporal (solo localhost)…");
    await pg.initialise();
    await pg.start();
    await pg.createDatabase(dbName);
    await run("node_modules/prisma/build/index.js", ["migrate", "deploy"], env);
    await run("node_modules/tsx/dist/cli.mjs", ["prisma/seed.ts"], env);
    await run("node_modules/next/dist/bin/next", ["build"], env);
    server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(http),
      ],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    server.stdout?.on("data", () => {});
    server.stderr?.on("data", () => {});
    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(`${env.APP_URL}/api/health`)).ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) throw new Error("El servidor local no inició");
    await run(
      "node_modules/tsx/dist/cli.mjs",
      [
        "--test",
        "tests/integration/api.test.ts",
        "tests/integration/category-migration.test.ts",
      ],
      env,
    );
    if (process.argv.includes("--browser"))
      await run("node_modules/@playwright/test/cli.js", ["test"], env);
    console.log(
      "Verificación local completada. No se desplegó ningún servicio.",
    );
  } finally {
    if (server) {
      server.kill();
      await new Promise((r) => setTimeout(r, 1000));
    }
    await pg.stop();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
