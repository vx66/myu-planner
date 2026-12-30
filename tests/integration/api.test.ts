import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
const base = process.env.TEST_URL;
const password = process.env.TEST_PASSWORD;
if (
  !base ||
  !password ||
  !new URL(base).hostname.match(/^(127\.0\.0\.1|localhost)$/)
)
  throw new Error(
    "Usa npm run verify:local. Estas pruebas solo usan cuentas y base temporales.",
  );
type ResponseData = Record<string, unknown>;
class Client {
  cookie = "";
  async request(path: string, body?: unknown, origin = base) {
    const response = await fetch(`${base}/api/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Cookie: this.cookie,
        Origin: origin!,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = response.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const type = response.headers.get("content-type");
    return {
      status: response.status,
      data: type?.includes("json")
        ? await response.json()
        : await response.text(),
    };
  }
}
test("flujos críticos con PostgreSQL real y rutas HTTP", async (t) => {
  const a = new Client(),
    b = new Client(),
    anonymous = new Client();
  let aBoot: ResponseData, bBoot: ResponseData;
  let privateId = "",
    sharedId = "",
    categoryId = "",
    contactId = "",
    donationId = "",
    deliveryId = "";
  await t.test("rutas privadas, CSRF e inicio de sesión", async () => {
    assert.equal((await anonymous.request("bootstrap")).status, 401);
    assert.equal(
      (
        await a.request(
          "login",
          { username: "testmyu", password, remember: true },
          "https://evil.example",
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await a.request("login", {
          username: "testmyu",
          password,
          remember: true,
        })
      ).status,
      200,
    );
    assert.match(a.cookie, /myu_session=/);
    assert.equal(
      (
        await b.request("login", {
          username: "testxergno",
          password,
          remember: false,
        })
      ).status,
      200,
    );
    aBoot = (await a.request("bootstrap")).data;
    bBoot = (await b.request("bootstrap")).data;
    assert.ok(aBoot.user);
    assert.ok(bBoot.user);
  });
  const create = async (
    c: Client,
    module: string,
    title: string,
    status: string,
    shared = false,
    data: object = {},
  ) => {
    const r = await c.request("records", {
      module,
      title,
      status,
      shared,
      data,
      date: new Date().toISOString(),
    });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    return r.data;
  };
  await t.test(
    "creación y autorización en tareas, diario y búsqueda",
    async () => {
      const p = await create(a, "tasks", "Secreto A", "Pendiente");
      privateId = p.id;
      const s = await create(a, "tasks", "Tarea compartida", "Pendiente", true);
      sharedId = s.id;
      const d = await create(a, "diary", "Mi diario privado", "Guardado");
      const rows = (await b.request("records")).data;
      assert.equal(
        rows.some((r: { id: string }) => r.id === privateId || r.id === d.id),
        false,
      );
      assert.equal(
        rows.some((r: { id: string }) => r.id === sharedId),
        true,
      );
      assert.equal(
        (await b.request(`records/${privateId}/duplicate`, {})).status,
        404,
      );
      assert.equal(
        (await b.request("records", { ...p, title: "Ataque" })).status,
        404,
      );
      assert.equal((await b.request("records?q=Secreto")).data.length, 0);
      assert.equal(
        (await b.request(`records/${sharedId}/trash`, {})).status,
        403,
      );
      assert.equal(
        (await b.request("records", { ...s, status: "Completado" })).status,
        200,
      );
      assert.equal(
        (await a.request("records", { ...s, status: "En progreso" })).status,
        409,
      );
    },
  );
  await t.test("categorías editables y eventos con calendario", async () => {
    const c = await a.request("categories", {
      name: "Prueba",
      color: "#A8E6CF",
      shared: true,
    });
    assert.equal(c.status, 200);
    categoryId = c.data.id;
    assert.equal(
      (await b.request("categories", { ...c.data, name: "Sin permiso" }))
        .status,
      403,
    );
    assert.equal(
      (
        await a.request("categories", {
          ...c.data,
          name: "Cosplay prueba",
          color: "#E5DDF7",
        })
      ).status,
      200,
    );
    const event = await a.request("records", {
      module: "events",
      title: "Sesión compartida",
      status: "Pendiente",
      date: new Date().toISOString(),
      shared: true,
      categoryId,
    });
    assert.equal(event.status, 200);
    const csv = await b.request("export");
    assert.match(csv.data, /Sesión compartida/);
    assert.doesNotMatch(csv.data, /Secreto A|Mi diario privado/);
    const ics = await b.request("export?format=ics");
    assert.match(ics.data, /BEGIN:VCALENDAR/);
    assert.match(ics.data, /Sesión compartida/);
  });
  await t.test(
    "donación, recompensa, agradecimiento y transacción idempotente",
    async () => {
      contactId = (
        await create(a, "contacts", "Contacto temporal", "Activo", true)
      ).id;
      const donation = await create(
        a,
        "donations",
        "Aporte confirmado",
        "Confirmada",
        true,
        {
          contactId,
          amount: "15000",
          currency: "CLP",
          reward: "Zing de prueba",
          platform: "Ko-fi",
        },
      );
      donationId = donation.id;
      const before = (await a.request("bootstrap")).data;
      assert.equal(before.transactions.length, 1);
      assert.equal(
        before.records.filter((r: { module: string }) => r.module === "rewards")
          .length,
        1,
      );
      assert.equal(
        before.records.filter((r: { module: string }) => r.module === "thanks")
          .length,
        1,
      );
      const edit = await a.request("records", {
        ...donation,
        data: { ...donation.data, amount: "16000" },
      });
      assert.equal(edit.status, 200);
      const after = (await a.request("bootstrap")).data;
      assert.equal(after.transactions.length, 1);
      assert.equal(Number(after.transactions[0].amount), 16000);
      assert.equal(
        after.records.filter((r: { module: string }) => r.module === "rewards")
          .length,
        1,
      );
      const privacy = await a.request("records", {
        ...edit.data,
        shared: false,
      });
      assert.equal(privacy.status, 200);
      assert.equal((await b.request("records?module=rewards")).data.length, 0);
      assert.equal(
        (await a.request("records", { ...privacy.data, status: "Reembolsada" }))
          .status,
        200,
      );
      assert.equal((await a.request("bootstrap")).data.transactions.length, 0);
    },
  );
  await t.test(
    "regalos físicos no generan ingreso; ventas generan entrega y moneda separada",
    async () => {
      await create(a, "gifts", "Regalo físico", "Recibido", true, {
        contactId,
        value: "50",
        currency: "USD",
        platform: "Throne",
      });
      assert.equal((await a.request("bootstrap")).data.transactions.length, 0);
      const set = await create(a, "sets", "Set temporal", "Disponible", true, {
        url: "https://drive.google.com/private-test",
        amount: "20",
        currency: "USD",
      });
      const sale = await create(
        a,
        "sales",
        "Venta de set",
        "Confirmada",
        true,
        { setId: set.id, contactId, amount: "20", currency: "USD" },
      );
      const records = (await a.request("records?module=deliveries")).data;
      assert.equal(records.length, 1);
      deliveryId = records[0].id;
      assert.equal(
        records[0].data.url,
        "https://drive.google.com/private-test",
      );
      assert.equal(
        (await a.request("records", { ...sale, description: "Cambio de nota" }))
          .status,
        200,
      );
      assert.equal(
        (await a.request("records?module=deliveries")).data.length,
        1,
      );
      assert.equal(
        (
          await a.request("records", {
            ...(await a.request("records?module=deliveries")).data[0],
            status: "Enviado",
          })
        ).status,
        200,
      );
      assert.equal(
        (await a.request(`records/${sale.id}/trash`, {})).status,
        200,
      );
      assert.equal((await a.request("bootstrap")).data.transactions.length, 0);
      assert.equal(
        (await a.request(`records/${sale.id}/restore`, {})).status,
        200,
      );
      assert.equal((await a.request("bootstrap")).data.transactions.length, 1);
    },
  );
  await t.test("streams, fotos, checklist y hábitos persisten", async () => {
    const stream = await create(
      a,
      "streams",
      "Stream de prueba",
      "Planificado",
      true,
      { game: "Gaming", duration: "120" },
    );
    assert.equal(stream.checklist.length, 4);
    const related = (await a.request("records?module=tasks")).data.filter(
      (r: { title: string }) => r.title.includes("Stream de prueba"),
    );
    assert.equal(related.length, 2);
    await a.request("records", { ...stream, description: "Edición" });
    assert.equal(
      (await a.request("records?module=tasks")).data.filter(
        (r: { title: string }) => r.title.includes("Stream de prueba"),
      ).length,
      2,
    );
    await create(a, "photos", "Sesión de prueba", "Planificada", true, {});
    const habit = await create(a, "habits", "Leer", "Activo");
    assert.equal(
      (await a.request(`records/${habit.id}/habit`, {})).status,
      200,
    );
    const updated = (await a.request("records?module=habits")).data[0];
    assert.equal(updated.data.completedDates.length, 1);
    assert.equal(
      (await b.request(`records/${habit.id}/habit`, {})).status,
      404,
    );
    assert.ok(donationId);
    assert.ok(deliveryId);
  });
  await t.test("rate limit devuelve error seguro", async () => {
    const c = new Client();
    for (let i = 0; i < 8; i++)
      assert.equal(
        (
          await c.request("login", {
            username: "doesnotexist",
            password: "not-a-real-password",
            remember: false,
          })
        ).status,
        401,
      );
    assert.equal(
      (
        await c.request("login", {
          username: "doesnotexist",
          password: "not-a-real-password",
          remember: false,
        })
      ).status,
      429,
    );
  });
  await t.test(
    "las relaciones de contactos compartidos no revelan registros privados",
    async () => {
      const secret = await create(
        a,
        "donations",
        "Aporte privado relacionado",
        "Pendiente de confirmación",
        false,
        { contactId, amount: "1", currency: "CLP" },
      );
      const contacts = (await b.request("records?module=contacts")).data;
      const person = contacts.find((r: { id: string }) => r.id === contactId);
      assert.equal(
        person.incoming.some(
          (l: { sourceId: string }) => l.sourceId === secret.id,
        ),
        false,
      );
    },
  );
  await t.test(
    "conversión de ideas idempotente y preservación de mensajes al editar aportes",
    async () => {
      const idea = await create(a, "ideas", "Idea a convertir", "Idea", false, {
        platform: "Instagram",
      });
      const first = await a.request(`records/${idea.id}/convert-posts`, {});
      assert.equal(first.status, 200);
      const second = await a.request(`records/${idea.id}/convert-posts`, {});
      assert.equal(first.data.id, second.data.id);
      const gift = (await a.request("records?module=gifts")).data[0];
      const thanks = (await a.request("records?module=thanks")).data.find(
        (r: { title: string }) => r.title.includes(gift.title),
      );
      const message = "Gracias por el regalo, mensaje revisado manualmente";
      assert.equal(
        (
          await a.request("records", {
            ...thanks,
            data: { ...thanks.data, message },
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await a.request("records", {
            ...gift,
            description: "Una nota adicional",
          })
        ).status,
        200,
      );
      assert.equal(
        (await a.request("records?module=thanks")).data.find(
          (r: { id: string }) => r.id === thanks.id,
        ).data.message,
        message,
      );
    },
  );
  await t.test(
    "categoría fotográfica: calendario, pestaña, búsqueda, exportación y privacidad sin copias",
    async () => {
      const category = await a.request("categories", {
        name: "Sesiones fotográficas",
        color: "#F4C8BB",
        shared: true,
      });
      assert.equal(category.status, 200);
      assert.equal(category.data.linkedModule, "photos");
      const base = {
        title: "Sesión desde calendario",
        module: "events",
        status: "Pendiente",
        date: new Date().toISOString(),
        categoryId: category.data.id,
        shared: true,
        data: { location: "Estudio" },
      };
      const event = await a.request("records", base);
      assert.equal(event.status, 200);
      const task = await a.request("records", {
        ...base,
        module: "tasks",
        title: "Seleccionar poses privadas",
        shared: false,
        data: {},
      });
      assert.equal(task.status, 200);
      let photos = (await a.request("records?module=photos")).data;
      assert.equal(
        photos.filter((r: { id: string }) => r.id === event.data.id).length,
        1,
      );
      assert.ok(photos.some((r: { id: string }) => r.id === task.data.id));
      const others = (await b.request("records?module=photos")).data;
      assert.ok(others.some((r: { id: string }) => r.id === event.data.id));
      assert.equal(
        others.some((r: { id: string }) => r.id === task.data.id),
        false,
      );
      assert.ok(
        (await a.request("records?module=photos&q=desde")).data.some(
          (r: { id: string }) => r.id === event.data.id,
        ),
      );
      const csv = (await b.request("export?module=photos")).data;
      assert.match(csv, /Sesión desde calendario/);
      assert.doesNotMatch(csv, /Seleccionar poses privadas/);
      const count = (await a.request("records")).data.length;
      const edit = await a.request("records", {
        ...event.data,
        title: "Sesión desde calendario editada",
      });
      assert.equal(edit.status, 200);
      assert.equal((await a.request("records")).data.length, count);
      assert.equal(
        (
          await a.request("categories", {
            ...category.data,
            name: "Mi estudio personalizado",
          })
        ).status,
        200,
      );
      photos = (await a.request("records?module=photos")).data;
      assert.ok(photos.some((r: { id: string }) => r.id === event.data.id));
      assert.equal(
        (
          await a.request("categories", {
            ...category.data,
            name: "Mi estudio personalizado",
            archived: true,
          })
        ).status,
        200,
      );
      assert.ok(
        (await a.request("records?module=photos")).data.some(
          (r: { id: string }) => r.id === event.data.id,
        ),
      );
      assert.equal(
        (
          await a.request("records", {
            ...edit.data,
            description: "Se puede editar con la categoría archivada",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await a.request("categories", {
            ...category.data,
            linkedModule: null,
            name: "Mi estudio personalizado",
          })
        ).status,
        200,
      );
      assert.equal(
        (await a.request("records?module=photos")).data.some(
          (r: { id: string }) => r.id === event.data.id,
        ),
        false,
      );
      assert.ok(
        (await a.request("records?module=events")).data.some(
          (r: { id: string }) => r.id === event.data.id,
        ),
      );
    },
  );
  await t.test(
    "cambiar contraseña invalida sesiones y el seed no la sobrescribe",
    async () => {
      const next = password + "X";
      assert.equal(
        (await a.request("password", { current: "incorrecta", next })).status,
        400,
      );
      assert.equal(
        (await a.request("password", { current: password, next })).status,
        200,
      );
      assert.equal((await a.request("bootstrap")).status, 401);
      const seed = spawnSync(
        process.execPath,
        ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"],
        { env: process.env, encoding: "utf8" },
      );
      assert.equal(seed.status, 0);
      const c = new Client();
      assert.equal(
        (
          await c.request("login", {
            username: "testmyu",
            password,
            remember: false,
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await c.request("login", {
            username: "testmyu",
            password: next,
            remember: false,
          })
        ).status,
        200,
      );
      // Restore original temporary password for browser tests.
      assert.equal(
        (await c.request("password", { current: next, next: password })).status,
        200,
      );
    },
  );
});
