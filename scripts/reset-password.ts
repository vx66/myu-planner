import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
const db = new PrismaClient();
async function main() {
  const username = process.env.RESET_USERNAME;
  const password = process.env.RESET_PASSWORD;
  if (
    !username ||
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password) > 72
  )
    throw new Error(
      "Configura RESET_USERNAME y RESET_PASSWORD (12 a 72 bytes).",
    );
  const user = await db.user.findUnique({
    where: { username: username.toLowerCase() },
  });
  if (!user) throw new Error("No se pudo restablecer la cuenta.");
  const passwordHash = await hash(password, 12);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: user.id } }),
    db.activityLog.create({
      data: {
        userId: user.id,
        action: "Contraseña restablecida por administrador",
      },
    }),
  ]);
  console.log("Contraseña restablecida. Todas las sesiones fueron cerradas.");
}
main()
  .catch(() => {
    console.error(
      "No se pudo restablecer. Revisa las variables y la conexión.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
