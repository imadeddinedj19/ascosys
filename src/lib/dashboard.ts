import {
  addDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfWeek,
  subMonths,
} from "date-fns";

export const presets = {
  today: "Aujourd’hui",
  week: "Semaine",
  month: "Mois",
  six: "6 mois",
  year: "Année",
  custom: "Personnalisé",
};
export type Query = Record<string, string | string[] | undefined>;
const iso = (d: Date) => format(d, "yyyy-MM-dd");
const day = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  isValid(parseISO(s));
export function period(
  q: Query,
  today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Algiers",
  }).format(new Date()),
) {
  const end = parseISO(today);
  const key =
    typeof q.p === "string" && Object.hasOwn(presets, q.p)
      ? (q.p as keyof typeof presets)
      : "six";
  const starts = {
    today,
    week: iso(startOfWeek(end, { weekStartsOn: 1 })),
    month: today.slice(0, 7) + "-01",
    six: iso(subMonths(end, 5)).slice(0, 7) + "-01",
    year: today.slice(0, 4) + "-01-01",
    custom: today,
  };
  const custom = key === "custom";
  const from = custom && day(q.from) ? q.from : starts[key];
  const to = custom && day(q.to) ? q.to : today;
  const days = differenceInCalendarDays(parseISO(to), parseISO(from)) + 1;
  const invalid =
    custom &&
    (!day(q.from) ||
      !day(q.to) ||
      days < 1 ||
      days > 366 ||
      to > today ||
      from < "1900-01-01");
  return {
    key,
    from,
    to,
    today,
    invalid,
    days,
    previous: iso(addDays(parseISO(from), invalid ? 0 : -days)),
    previousEnd: iso(addDays(parseISO(from), -1)),
    source: q.source === "bon" ? ("bon" as const) : ("facture" as const),
  };
}
export type Period = ReturnType<typeof period>;
export const displayDate = (s: string) => s.split("-").reverse().join("/");
export const cents = (n: number) => Math.round(Number(n) * 100);
export function summarize(
  p: Period,
  docs: { date: string; client_id: string; total_ttc: number }[],
  payments: { date: string; montant: number }[],
) {
  const monthly = p.days > 45;
  const bins = new Map<
    string,
    { label: string; sales: number; paid: number }
  >();
  const bucket = (date: string) => (monthly ? date.slice(0, 7) : date);
  const first = parseISO(p.from);
  for (let i = 0; i < p.days; i++) {
    const d = addDays(first, i);
    const k = bucket(iso(d));
    if (!bins.has(k))
      bins.set(k, {
        label: monthly
          ? d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })
          : format(d, "dd/MM"),
        sales: 0,
        paid: 0,
      });
  }
  let sales = 0,
    previous = 0,
    count = 0,
    paid = 0,
    oldPaid = 0;
  const clients = new Map<string, number>(),
    prior = new Set<string>();
  for (const d of docs) {
    const amount = cents(d.total_ttc);
    if (d.date < p.from) {
      previous += amount;
      prior.add(d.client_id);
      continue;
    }
    sales += amount;
    count++;
    clients.set(d.client_id, (clients.get(d.client_id) ?? 0) + amount);
    bins.get(bucket(d.date))!.sales += amount;
  }
  for (const r of payments) {
    const amount = cents(r.montant);
    if (r.date < p.from) {
      oldPaid += amount;
      continue;
    }
    paid += amount;
    bins.get(bucket(r.date))!.paid += amount;
  }
  return {
    sales,
    previous,
    count,
    paid,
    oldPaid,
    clients,
    inactive: [...prior].filter((id) => !clients.has(id)),
    points: [...bins.values()].map((b) => ({
      ...b,
      sales: b.sales / 100,
      paid: b.paid / 100,
    })),
  };
}

type Result<T> = { data: T[] | null; count: number | null; error: unknown };
export async function pages<T>(
  read: (start: number, end: number) => PromiseLike<Result<T>>,
) {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await read(rows.length, rows.length + 499);
    if (error || !data) throw Error("Lecture impossible");
    rows.push(...data);
    if (
      count === null ||
      rows.length > count ||
      (!data.length && rows.length < count)
    )
      throw Error("Résultat incomplet");
    if (rows.length === count) return rows;
  }
}
