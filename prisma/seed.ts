import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { inferCategoryModule } from "../src/lib/category-modules";
const db = new PrismaClient();
async function main() {
  for (const n of [1, 2]) {
    const username = process.env[`SEED_USER${n}_USERNAME`]?.toLowerCase();
    const name = process.env[`SEED_USER${n}_NAME`];
    const password = process.env[`SEED_USER${n}_PASSWORD`];
    if (!username || !name)
      throw new Error(`Configura SEED_USER${n}_USERNAME y NAME`);
    if (await db.user.findUnique({ where: { username } })) continue;
    if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
      throw new Error(`Configura SEED_USER${n}_PASSWORD (12 a 72 bytes)`);
    const passwordHash = await hash(password, 12);
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { username, name, passwordHash },
      });
      const categories = [
        ["Vida personal", "#A8E6CF"],
        ["Salud y psicólogo", "#E5DDF7"],
        ["Médico", "#F3B9BB"],
        ["Gaming", "#BCD6F7"],
        ["Compras", "#F6E8AE"],
        ["Descanso", "#C4EAF0"],
        ["Amigos y familia", "#F8DCE5"],
        ["Cosplay", "#D8C5EF"],
        ["Streaming", "#C5B3F1"],
        ["Redes sociales", "#AFCFEF"],
        ["Sesiones fotográficas", "#F4C8BB"],
        ["Convenciones", "#F7D3B0"],
        ["Entregas", "#B8DFBD"],
        ["Trabajo", "#BCCCD9"],
        ["Estudios", "#E9DCC4"],
        ["Otros", "#D3D8D5"],
      ];
      await tx.category.createMany({
        data: categories.map(([name, color], position) => ({
          ownerId: user.id,
          name,
          color,
          position,
          shared: n === 1,
          linkedModule: inferCategoryModule(name),
        })),
      });
      for (const [language, message] of [
        [
          "Español",
          "¡Gracias, {nombre}, por tu apoyo! Me hace muy feliz compartir este camino contigo ♡",
        ],
        [
          "Inglés",
          "Thank you, {nombre}, for your support! It means so much to me ♡",
        ],
        ["Japonés", "{nombre}さん、応援してくれてありがとうございます！♡"],
      ])
        await tx.record.create({
          data: {
            ownerId: user.id,
            module: "templates",
            title: `Gracias · ${language}`,
            status: "Activa",
            data: { language, message },
          },
        });
    });
  }
  console.log(
    "Inicialización completada. Las cuentas existentes se conservaron.",
  );
}
main()
  .catch(() => {
    console.error(
      "No se pudo inicializar. Revisa las variables y la conexión; no se imprimen credenciales.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
