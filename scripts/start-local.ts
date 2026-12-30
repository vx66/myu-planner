import EmbeddedPostgres from "embedded-postgres";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";

const root = path.resolve(".local-data");
const configPath = path.join(root, "database.json");
const envPath = path.resolve(".env");
let envText = "";
let managedDatabase: EmbeddedPostgres | undefined;
async function portAvailable(port: number) {
  const server = createServer();
  return new Promise<boolean>((resolve) => {
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
}
function setEnv(key: string, value: string) {
  const expression = new RegExp(`^${key}=.*$`, "m");
  envText = expression.test(envText)
    ? envText.replace(expression, `${key}=${value}`)
    : `${envText.trimEnd()}\n${key}=${value}\n`;
  process.env[key] = value;
}
async function run(script: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, [script, ...args], {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  await new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(
            new Error(
              "No se pudo completar la preparación local. Revisa la conexión y la configuración.",
            ),
          ),
    );
  });
}
async function main() {
  try {
    envText = await readFile(envPath, "utf8");
  } catch {
    envText = await readFile(".env.example", "utf8");
    await writeFile(envPath, envText, { mode: 0o600 });
  }
  process.loadEnvFile(envPath);
  await mkdir(root, { recursive: true });
  const appPort = 3000;
  if (!(await portAvailable(appPort)))
    throw new Error(
      "El puerto 3000 ya está ocupado. No se modificó el servicio existente.",
    );
  let config: { user: string; port: number; database: string } | null = null;
  try {
    config = JSON.parse(await readFile(configPath, "utf8"));
  } catch {}
  const configured =
    process.env.DATABASE_URL &&
    !/CHANGE_ME|REEMPLAZAR|CONTRASENA_CODIFICADA/.test(
      process.env.DATABASE_URL,
    );
  if (!configured) {
    if (config)
      throw new Error(
        "La base local ya existe. Restaura su DATABASE_URL en .env para conservar el acceso.",
      );
    let port = 55432;
    while (!(await portAvailable(port))) port++;
    config = { user: "myu", port, database: "myu" };
    const password = randomBytes(32).toString("hex");
    setEnv(
      "DATABASE_URL",
      `postgresql://${config.user}:${password}@127.0.0.1:${port}/${config.database}?schema=public`,
    );
    setEnv("POSTGRES_PASSWORD", password);
    await writeFile(envPath, envText, { mode: 0o600 });
    await writeFile(configPath, JSON.stringify(config), { mode: 0o600 });
  }
  setEnv("APP_URL", "http://localhost:3000");
  await writeFile(envPath, envText, { mode: 0o600 });
  const databaseUrl = new URL(process.env.DATABASE_URL!);
  let pg: EmbeddedPostgres | undefined;
  if (
    config &&
    databaseUrl.hostname === "127.0.0.1" &&
    Number(databaseUrl.port) === config.port
  ) {
    if (await portAvailable(config.port)) {
      const directory = path.resolve(root, "postgres");
      if (!directory.startsWith(root + path.sep))
        throw new Error("Directorio de datos local no válido");
      pg = new EmbeddedPostgres({
        databaseDir: directory,
        user: config.user,
        password: decodeURIComponent(databaseUrl.password),
        port: config.port,
        persistent: true,
        authMethod: "scram-sha-256",
        initdbFlags: ["--locale=C", "--encoding=UTF8"],
        postgresFlags: ["-h", "127.0.0.1"],
        onLog: () => {},
        onError: () => {},
      });
      managedDatabase = pg;
      console.log("Preparando PostgreSQL local persistente…");
      let initialized = true;
      try {
        await access(path.join(directory, "PG_VERSION"));
      } catch {
        initialized = false;
      }
      if (!initialized) await pg.initialise();
      await pg.start();
      const client = pg.getPgClient("postgres", "127.0.0.1");
      await client.connect();
      try {
        const exists = await client.query(
          "SELECT 1 FROM pg_database WHERE datname = $1",
          [config.database],
        );
        if (!exists.rowCount) await pg.createDatabase(config.database);
      } finally {
        await client.end();
      }
    }
  }
  const initialLogin = {
    username: process.env.SEED_USER1_USERNAME,
    password: process.env.SEED_USER1_PASSWORD,
  };
  const seedEnv = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
  await run(
    "node_modules/prisma/build/index.js",
    ["migrate", "deploy"],
    seedEnv,
  );
  await run("node_modules/tsx/dist/cli.mjs", ["prisma/seed.ts"], seedEnv);
  // Initial passwords are used only by seed, then removed from the local file and server environment.
  for (const key of ["SEED_USER1_PASSWORD", "SEED_USER2_PASSWORD"]) {
    setEnv(key, "");
    delete process.env[key];
  }
  await writeFile(envPath, envText, { mode: 0o600 });
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(appPort),
    ],
    {
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: "inherit",
      windowsHide: true,
    },
  );
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    server.kill();
    await pg?.stop();
  };
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
  server.once("error", () => {
    console.error("No se pudo iniciar el servidor local.");
    void stop();
    process.exitCode = 1;
  });
  server.once("exit", () => void stop());
  for (let i = 0; i < 90; i++) {
    try {
      const response = await fetch("http://localhost:3000/api/health");
      if (response.ok) {
        if (initialLogin.username && initialLogin.password) {
          const login = await fetch("http://localhost:3000/api/login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: "http://localhost:3000",
            },
            body: JSON.stringify({ ...initialLogin, remember: false }),
          });
          if (login.ok) {
            const cookie = login.headers.get("set-cookie")?.split(";")[0];
            if (cookie)
              await fetch("http://localhost:3000/api/logout", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Origin: "http://localhost:3000",
                  Cookie: cookie,
                },
                body: "{}",
              });
            console.log(
              "Inicio de sesión comprobado. Contraseñas iniciales retiradas del archivo de configuración.",
            );
          } else
            console.log(
              "Las cuentas están preparadas. Usa tu contraseña vigente para iniciar sesión.",
            );
        }
        console.log("MYU_LOCAL_READY http://localhost:3000");
        return;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  await stop();
  throw new Error("El servidor no respondió al health check local.");
}
main().catch(async () => {
  await managedDatabase?.stop();
  console.error(
    "No se pudo preparar el entorno local. Comprueba el puerto 3000 y la configuración de la base. No se borraron datos.",
  );
  process.exitCode = 1;
});
