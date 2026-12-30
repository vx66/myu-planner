export type Owned = { ownerId: string; shared: boolean; module?: string };
export function canRead(userId: string, item: Owned) {
  return item.ownerId === userId || (item.shared && item.module !== "diary");
}
export function visibleTo(userId: string) {
  return {
    OR: [{ ownerId: userId }, { shared: true, module: { not: "diary" } }],
  };
}
export function categoryVisibleTo(userId: string) {
  return { OR: [{ ownerId: userId }, { shared: true }] };
}
export function localDay(date: Date, timeZone = "America/Santiago") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function moneyByCurrency(
  rows: { amount: unknown; currency: string; type: string }[],
) {
  const sums: Record<
    string,
    { income: number; expense: number; balance: number }
  > = {};
  for (const row of rows) {
    const s = (sums[row.currency] ??= { income: 0, expense: 0, balance: 0 });
    if (row.type === "Gasto") s.expense += Number(row.amount);
    else s.income += Number(row.amount);
    s.balance = s.income - s.expense;
  }
  return sums;
}
