export function dateKey(value: string | Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function formatDate(
  value: string | Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  return new Intl.DateTimeFormat("es-CL", { ...options, timeZone }).format(
    new Date(value),
  );
}
export function toZonedInput(value: string | null, timeZone: string) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const p = (key: string) => parts.find((x) => x.type === key)?.value;
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}`;
}
export function fromZonedInput(value: string, timeZone: string) {
  if (!value) return null;
  const utc = new Date(value + "Z");
  let guess = utc.getTime();
  for (let i = 0; i < 3; i++) {
    const rendered = toZonedInput(new Date(guess).toISOString(), timeZone);
    const offset = new Date(rendered + "Z").getTime() - guess;
    guess = utc.getTime() - offset;
  }
  const result = new Date(guess).toISOString();
  if (toZonedInput(result, timeZone) !== value)
    throw new Error(
      "Esta hora no existe por el cambio de horario. Elige otra hora.",
    );
  return result;
}
export function isDone(status: string) {
  return [
    "Completado",
    "Completada",
    "Finalizado",
    "Finalizada",
    "Realizado",
    "Realizada",
    "Enviado",
    "Confirmado",
    "Entrega confirmada",
    "Publicado",
    "Cancelado",
    "Cancelada",
    "Archivado",
    "Archivada",
  ].includes(status);
}
