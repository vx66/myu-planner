import { randomBytes, createHash } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { redirect } from "next/navigation";
export const SESSION_COOKIE = "myu_session";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    include: { user: true },
  });
  if (!s || s.expiresAt < new Date()) return null;
  const { passwordHash: _, ...user } = s.user;
  void _;
  return { ...user, sessionId: s.id };
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new AppError("Inicia sesión para continuar", 401);
  return u;
}
export async function pageUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}
export async function verifyOrigin(request: Request) {
  const configured = new URL(process.env.APP_URL || "http://localhost:3000")
    .origin;
  if (request.headers.get("origin") !== configured)
    throw new AppError("Origen de la solicitud no permitido", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new AppError("Formato no permitido", 415);
}
export async function login(
  username: string,
  password: string,
  remember: boolean,
) {
  const normalized = username.trim().toLowerCase();
  if (normalized.length > 40 || Buffer.byteLength(password, "utf8") > 72)
    throw new AppError("Credenciales no válidas", 401);
  // Database-backed per-account limit, independent of spoofable proxy headers.
  const key = digest(`login:${normalized}`);
  const now = new Date();
  const attempt = await db.$transaction(async (tx) => {
    await tx.loginAttempt.upsert({
      where: { key },
      create: { key, count: 0, resetsAt: new Date(now.getTime() + 15 * 60e3) },
      update: {},
    });
    await tx.loginAttempt.updateMany({
      where: { key, resetsAt: { lte: now } },
      data: { count: 0, resetsAt: new Date(now.getTime() + 15 * 60e3) },
    });
    return tx.loginAttempt.update({
      where: { key },
      data: { count: { increment: 1 } },
    });
  });
  if (attempt.count > 8)
    throw new AppError("Demasiados intentos. Inténtalo en 15 minutos.", 429);
  const user = await db.user.findUnique({ where: { username: normalized } });
  const dummy = "$2b$12$6dHNi0JgNEh/64FUV0DMUeGAsKhQpPtVRYSxs5c9pMXshdqS4KBci";
  const valid = await compare(password, user?.passwordHash ?? dummy);
  if (!user || !valid)
    throw new AppError("Usuario o contraseña incorrectos", 401);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + (remember ? 30 : 1) * 86400e3);
  await db.$transaction([
    db.loginAttempt.deleteMany({ where: { key } }),
    db.session.create({
      data: { tokenHash: digest(token), userId: user.id, expiresAt },
    }),
    db.activityLog.create({
      data: { userId: user.id, action: "Inicio de sesión" },
    }),
  ]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: remember ? expiresAt : undefined,
  });
}
export async function logout() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token)
    await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  (await cookies()).delete(SESSION_COOKIE);
}
export async function changePassword(
  userId: string,
  current: string,
  next: string,
) {
  if (next.length < 12 || Buffer.byteLength(next, "utf8") > 72)
    throw new AppError("Usa entre 12 y 72 bytes para la nueva contraseña");
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await compare(current, user.passwordHash)))
    throw new AppError("Contraseña actual incorrecta");
  const passwordHash = await hash(next, 12);
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId } }),
    db.activityLog.create({
      data: { userId, action: "Contraseña cambiada; sesiones cerradas" },
    }),
  ]);
  (await cookies()).delete(SESSION_COOKIE);
}
export async function requestHeaders() {
  return headers();
}
