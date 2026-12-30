export function csvCell(value: unknown) {
  let v = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(v)) v = `'${v}`;
  return `"${v.replaceAll('"', '""')}"`;
}
export function toCSV(headers: string[], rows: unknown[][]) {
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")
  );
}
export function icsEscape(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;")
    .replaceAll("\r", "");
}
export function toICS(
  rows: {
    id: string;
    title: string;
    date: Date | null;
    endDate: Date | null;
    updatedAt: Date;
    data?: unknown;
  }[],
) {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Myus Diary//ES",
    "CALSCALE:GREGORIAN",
    ...rows
      .filter((r) => r.date)
      .flatMap((r) => [
        "BEGIN:VEVENT",
        `UID:${r.id}@myus-diary`,
        `DTSTAMP:${stamp(r.updatedAt)}`,
        `DTSTART:${stamp(r.date!)}`,
        `DTEND:${stamp(r.endDate ?? new Date(r.date!.getTime() + 3600000))}`,
        `SUMMARY:${icsEscape(r.title)}`,
        ...((r.data as { recurrence?: string })?.recurrence &&
        (
          { Diaria: "DAILY", Semanal: "WEEKLY", Mensual: "MONTHLY" } as Record<
            string,
            string
          >
        )[(r.data as { recurrence: string }).recurrence]
          ? [
              `RRULE:FREQ=${({ Diaria: "DAILY", Semanal: "WEEKLY", Mensual: "MONTHLY" } as Record<string, string>)[(r.data as { recurrence: string }).recurrence]}`,
            ]
          : []),
        "END:VEVENT",
      ]),
    "END:VCALENDAR",
  ];
  // RFC 5545: fold at a maximum of 75 octets without splitting UTF-8 characters.
  return (
    lines
      .map((line) => {
        let out = "",
          chunk = "";
        for (const char of line) {
          if (Buffer.byteLength(chunk + char) > 74) {
            out += chunk + "\r\n ";
            chunk = "";
          }
          chunk += char;
        }
        return out + chunk;
      })
      .join("\r\n") + "\r\n"
  );
}
