import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/auth";
import { assistantOverview, usd } from "@/server/chat/admin";
import { assistantPurgeAction, assistantRequestAction, assistantSwitchAction } from "../../actions";
import { dtf } from "../../format";
import { adminI18n } from "../../i18n";

const PROBLEM_EN: Record<string, string> = {
  ENV_DISABLED: "Disabled in server settings (CHAT_ENABLED is not true).",
  NO_KEY: "ANTHROPIC_API_KEY is missing from the server .env file.",
  NO_MODEL: "ANTHROPIC_MODEL is not set.",
  NO_PRICES: "Model token prices (CHAT_PRICE_INPUT/OUTPUT_PER_MTOK) are not set; cost cannot be calculated.",
  NO_BUDGET: "Daily/monthly budget (CHAT_DAILY_BUDGET_USD / CHAT_MONTHLY_BUDGET_USD) is not set.",
  ADMIN_OFF: "Settings are fine; the assistant is switched off from this panel.",
};
const PROBLEM: Record<string, string> = {
  ENV_DISABLED: "Sunucu ayarında kapalı (CHAT_ENABLED=true değil).",
  NO_KEY: "ANTHROPIC_API_KEY sunucu .env dosyasında yok.",
  NO_MODEL: "ANTHROPIC_MODEL ayarlanmamış.",
  NO_PRICES: "Model token fiyatları (CHAT_PRICE_INPUT/OUTPUT_PER_MTOK) ayarlanmamış; maliyet hesaplanamaz.",
  NO_BUDGET: "Günlük/aylık bütçe (CHAT_DAILY_BUDGET_USD / CHAT_MONTHLY_BUDGET_USD) ayarlanmamış.",
  ADMIN_OFF: "Ayarlar tamam; asistan bu panelden kapalı.",
};
const KIND: Record<string, [string, string]> = { HANDOFF: ["Yetkiliyle görüşme", "Talk to staff"], RENTAL_CALLBACK: ["Kiralama geri arama", "Rental call-back"], SALES_INQUIRY: ["OSK satış", "OSK sales"], TEST_DRIVE: ["OSK test sürüşü", "OSK test drive"], SERVICE_APPOINTMENT: ["OSK servis randevusu", "OSK service appointment"] };
const STATUS: Record<string, [string, string]> = { SUBMITTED: ["Yeni", "New"], HANDLED: ["İlgilenildi", "Handled"], CANCELLED: ["İptal", "Cancelled"] };

export default function AssistantAdmin() {
  return (
    <Suspense fallback={<p className="text-ink-soft">Yükleniyor… / Loading…</p>}>
      <Inner />
    </Suspense>
  );
}

async function Inner() {
  const admin = await requireAdmin();
  if (admin.role !== "owner") notFound();
  const o = await assistantOverview();
  const { t, lang } = await adminI18n();
  const dt = (x: Date | string) => dtf(x, lang);
  const c = o.status.cfg;
  const owner = admin.role === "owner";
  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold">{t("Yapay zekâ asistanı", "AI assistant")}</h1>
        <p className="mt-2 text-ink-soft">{t("Sitedeki müşteri asistanı (Claude API). Fiyat ve müsaitliği rezervasyon motorundan alır; rezervasyon yapmaz, talepleri müşteri onaylayınca buraya düşer.", "The customer assistant on the site (Claude API). It reads prices and availability from the booking engine; it does not make bookings, and requests land here once the customer confirms them.")}</p>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-paper p-5">
          <h2 className="font-semibold">{t("Durum", "Status")}</h2>
          <p className={`mt-2 text-lg font-bold ${o.status.ready ? "text-[#14653a]" : "text-alert"}`}>{o.status.ready ? t("Açık – yanıt veriyor", "On – answering") : t("Kapalı", "Off")}</p>
          {o.status.problem && <p className="mt-1 text-sm text-ink-soft">{(lang === "en" ? PROBLEM_EN : PROBLEM)[o.status.problem] ?? o.status.problem}</p>}
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-ink-soft">{t("API anahtarı", "API key")}</dt><dd>{c.hasKey ? t("Tanımlı", "Set") : t("Yok", "Missing")}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-soft">Model</dt><dd className="font-mono text-xs">{c.model ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-soft">{t("Araç turu / çıktı", "Tool rounds / output")}</dt><dd>{c.maxToolRounds} / {c.maxOutputTokens} token</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-soft">{t("Saklama", "Retention")}</dt><dd>{c.retentionDays} {t("gün", "days")}</dd></div>
          </dl>
          {owner && (
            <form action={assistantSwitchAction} className="mt-4">
              <input type="hidden" name="state" value={o.status.problem === "ADMIN_OFF" || !o.status.ready ? "on" : "off"} />
              <button className={`${o.status.ready ? "btn-quiet" : "btn-ink"} !py-2 text-sm`}>{o.status.ready ? t("Asistanı kapat", "Turn assistant off") : t("Asistanı aç", "Turn assistant on")}</button>
            </form>
          )}
        </div>
        <div className="rounded-2xl bg-paper p-5">
          <h2 className="font-semibold">{t("Harcama", "Spend")}</h2>
          <p className="mt-2 text-sm text-ink-soft">{t("Bugün (UTC)", "Today (UTC)")}</p>
          <p className="text-lg font-bold">{usd(o.today)} <span className="text-sm font-normal text-ink-soft">/ {c.dailyBudgetUsd !== null ? `$${c.dailyBudgetUsd}` : t("bütçe yok", "no budget")}</span></p>
          <p className="mt-2 text-sm text-ink-soft">{t("Bu ay", "This month")}</p>
          <p className="text-lg font-bold">{usd(o.month)} <span className="text-sm font-normal text-ink-soft">/ {c.monthlyBudgetUsd !== null ? `$${c.monthlyBudgetUsd}` : t("bütçe yok", "no budget")}</span></p>
          <p className="mt-2 text-xs text-ink-soft">{t("Bütçe dolunca asistan çağrı yapmaz, müşteriye telefon/WhatsApp gösterir. Tutarlar .env'deki token fiyatlarıyla hesaplanır; kesin fatura Anthropic Console'dadır.", "When the budget is used up the assistant stops calling the API and shows the customer the phone/WhatsApp number. Amounts use the token prices in .env; the exact invoice is in the Anthropic Console.")}</p>
        </div>
        <div className="rounded-2xl bg-paper p-5">
          <h2 className="font-semibold">{t("Son 14 gün", "Last 14 days")}</h2>
          {o.days.length === 0 ? <p className="mt-2 text-sm text-ink-soft">{t("Kullanım yok.", "No usage.")}</p> : (
            <table className="mt-2 w-full text-sm">
              <thead className="text-left text-ink-soft"><tr><th className="font-medium">{t("Gün", "Day")}</th><th className="font-medium">{t("Çağrı", "Calls")}</th><th className="font-medium">{t("Hata", "Errors")}</th><th className="text-right font-medium">$</th></tr></thead>
              <tbody>{o.days.map((d) => <tr key={d.day.toISOString()}><td>{d.day.toISOString().slice(5, 10)}</td><td>{d.requests}</td><td>{d.errors}</td><td className="text-right">{usd(d.costUsd)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">{t("Talepler", "Requests")}</h2>
        <p className="mt-1 text-sm text-ink-soft">{t("Müşterinin “Onayla” ile gönderdikleri.", "Requests the customer sent with “Confirm”.")} {o.drafts > 0 && t(`${o.drafts} taslak müşteri onayı bekliyor (burada görünmez).`, `${o.drafts} draft(s) await customer confirmation (not shown here).`)} {t("SMTP ayarlıysa ayrıca e-posta gider.", "An e-mail is also sent if SMTP is configured.")}</p>
        {o.requests.length === 0 ? <p className="mt-4 rounded-2xl bg-paper p-6 text-ink-soft">{t("Henüz talep yok.", "No requests yet.")}</p> : (
          <ul className="mt-4 space-y-3">
            {o.requests.map((r) => (
              <li key={r.id} className="rounded-2xl bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{t(KIND[r.kind])} · {r.name} · <a className="text-aegean" href={`tel:${r.phone.replace(/\s/g, "")}`}>{r.phone}</a>{r.email && <> · <a className="text-aegean" href={`mailto:${r.email}`}>{r.email}</a></>}</p>
                  <span className="rounded-full bg-stone px-3 py-1 text-sm font-semibold">{t(STATUS[r.status])}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm">{r.details}</p>
                <p className="mt-2 text-xs text-ink-soft">{r.preferred && `${t("Tercih", "Preferred")}: ${r.preferred} · `}{dt(r.confirmedAt ?? r.createdAt)} · {r.locale.toUpperCase()} · {r.emailedAt ? t("e-posta gitti", "e-mail sent") : t("e-posta gitmedi", "e-mail not sent")} · <Link className="text-aegean" href={`/admin/assistant/${r.sessionId}`}>{t("Sohbet", "Chat")}</Link></p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["HANDLED", "CANCELLED", "SUBMITTED"] as const).filter((s) => s !== r.status).map((s) => (
                    <form key={s} action={assistantRequestAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className={`${s === "HANDLED" ? "btn-ink" : "btn-quiet"} !py-1.5 text-sm`}>{s === "HANDLED" ? t("İlgilenildi", "Mark handled") : s === "CANCELLED" ? t("İptal", "Cancel") : t("Yeniye al", "Back to new")}</button>
                    </form>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold">{t("Yanıtlanamayan sorular", "Unanswered questions")}</h2>
        <p className="mt-1 text-sm text-ink-soft">{t("Asistanın bilgisi olmadığı veya hata/bütçe nedeniyle yanıt veremediği sorular. Sık gelenleri sitedeki içeriğe eklemek asistanı da iyileştirir.", "Questions the assistant had no knowledge of or could not answer because of an error or budget. Adding frequent ones to the site content also improves the assistant.")}</p>
        {o.unanswered.length === 0 ? <p className="mt-4 rounded-2xl bg-paper p-6 text-ink-soft">{t("Yok.", "None.")}</p> : (
          <ul className="mt-4 divide-y divide-ink/10 rounded-2xl bg-paper">
            {o.unanswered.map((u) => (
              <li key={u.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4 text-sm">
                <span className="min-w-0 flex-1 break-words">{u.question}</span>
                <span className="text-xs text-ink-soft">{/^\[[A-Z]+\]$/.test(u.text) ? u.text : t("bilgi yok", "no knowledge")} · {dt(u.createdAt)} · <Link className="text-aegean" href={`/admin/assistant/${u.sessionId}`}>{t("Sohbet", "Chat")}</Link></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{t("Son sohbetler", "Recent chats")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t(`${c.retentionDays} günden eski sohbetler otomatik silinir (IP adresi saklanmaz, yalnız tek yönlü özet).`, `Chats older than ${c.retentionDays} days are deleted automatically (IP addresses are not stored, only a one-way hash).`)}</p>
          </div>
          {owner && <form action={assistantPurgeAction}><button className="btn-quiet !py-1.5 text-sm">{t("Eskileri şimdi temizle", "Purge old chats now")}</button></form>}
        </div>
        {o.sessions.length === 0 ? <p className="mt-4 rounded-2xl bg-paper p-6 text-ink-soft">{t("Henüz sohbet yok.", "No chats yet.")}</p> : (
          <table className="mt-4 w-full rounded-2xl bg-paper text-sm">
            <thead className="text-left text-ink-soft"><tr><th className="p-3 font-medium">{t("Son mesaj", "Last message")}</th><th className="p-3 font-medium">{t("Dil", "Lang")}</th><th className="p-3 font-medium">{t("Mesaj", "Messages")}</th><th className="p-3 font-medium">{t("Talep", "Requests")}</th><th className="p-3 text-right font-medium">{t("Maliyet", "Cost")}</th></tr></thead>
            <tbody className="divide-y divide-ink/10">
              {o.sessions.map((s) => (
                <tr key={s.id}><td className="p-3"><Link className="text-aegean" href={`/admin/assistant/${s.id}`}>{dt(s.lastAt)}</Link></td><td className="p-3">{s.locale.toUpperCase()}</td><td className="p-3">{s.messages}</td><td className="p-3">{s._count.requests}</td><td className="p-3 text-right">{usd(s.costUsd)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
