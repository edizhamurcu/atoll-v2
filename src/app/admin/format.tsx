import { getLang, type Lang } from "./i18n";

const TZ = process.env.BUSINESS_TZ ?? "Asia/Famagusta";
const loc = (l: Lang) => (l === "en" ? "en-GB" : "tr-TR");
export const dtf = (d: Date | string, l: Lang = "tr") => new Intl.DateTimeFormat(loc(l), { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(new Date(d));
export const tmf = (d: Date | string, l: Lang = "tr") => new Intl.DateTimeFormat(loc(l), { timeStyle: "short", timeZone: TZ }).format(new Date(d));
export const gbp = (v: { toString(): string } | number | string) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number(v.toString()));
export const STATUS_LABELS: Record<Lang, Record<string, string>> = {
  tr: { HOLD: "Ayrıldı (ödeme ekranı)", PENDING_PAYMENT: "Ödeme bekliyor", CONFIRMED: "Onaylı", CANCELLED: "İptal", EXPIRED: "Süresi doldu", COMPLETED: "Tamamlandı", NO_SHOW: "Gelmedi" },
  en: { HOLD: "Held (payment screen)", PENDING_PAYMENT: "Awaiting payment", CONFIRMED: "Confirmed", CANCELLED: "Cancelled", EXPIRED: "Expired", COMPLETED: "Completed", NO_SHOW: "No-show" },
};
export const STATUS_TONE: Record<string, string> = { CONFIRMED: "bg-aegean-wash text-ink", PENDING_PAYMENT: "bg-amber-100 text-amber-900", HOLD: "bg-stone-deep text-ink", CANCELLED: "bg-red-50 text-alert", EXPIRED: "bg-stone-deep text-ink-soft", COMPLETED: "bg-ink text-white", NO_SHOW: "bg-red-100 text-alert" };
export async function StatusBadge({ s }: { s: string }) {
  const lang = await getLang();
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[s] ?? ""}`}>{STATUS_LABELS[lang][s] ?? s}</span>;
}

/** Inline bilingual text for server components: <T tr="Giriş" en="Sign in" />. */
export async function T({ tr, en }: { tr: string; en: string }) {
  return (await getLang()) === "en" ? en : tr;
}
