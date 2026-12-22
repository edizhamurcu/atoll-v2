import { Suspense } from "react";
import { ActionForm } from "../../action-form";
import { blockAction, deleteBlockAction, vehicleStatusAction } from "../../actions";
import { dtf } from "../../format";
import { adminI18n } from "../../i18n";
import { fleetOverview, todayLocal } from "@/server/admin/ops";

const STATE: Record<string, [string, string, string]> = { available: ["Müsait", "Available", "text-aegean"], on_rent: ["Kirada", "On rent", "text-ink"], maintenance: ["Bakımda", "In maintenance", "text-alert"] };

export default async function FleetPage() {
  const { t } = await adminI18n();
  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t("Filo", "Fleet")}</h1>
      <Suspense fallback={<p className="mt-6 text-ink-soft">Yükleniyor… / Loading…</p>}>
        <Inner />
      </Suspense>
    </div>
  );
}

async function Inner() {
  const { vehicles, board, blocks } = await fleetOverview();
  const { t, lang } = await adminI18n();
  const dt = (x: Date | string) => dtf(x, lang);
  const live = new Map(board.map((b) => [b.vehicleId, b]));
  const today = todayLocal();
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
      <div className="overflow-x-auto rounded-2xl bg-paper">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-ink/10 text-ink-soft"><tr>{(lang === "en" ? ["Plate", "Model", "Now", "Next", ""] : ["Plaka", "Model", "Şu an", "Sıradaki", ""]).map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {vehicles.map((v) => {
              const s = live.get(v.id);
              const [labelTr, labelEn, tone] = STATE[s?.state ?? "available"];
              const label = t(labelTr, labelEn);
              return (
                <tr key={v.id} className="border-b border-ink/5">
                  <td className="px-4 py-2.5 font-semibold">{v.plate}</td>
                  <td className="px-4 py-2.5">{v.model.make} {v.model.model} <span className="text-ink-soft">{v.year ?? ""} {v.color ?? ""}</span></td>
                  <td className={`px-4 py-2.5 font-medium ${tone}`}>{label}{s?.currentBooking && <span className="block text-xs font-normal text-ink-soft">{s.currentBooking.ref}, {t("iade", "returns")} {dt(s.currentBooking.until!)}</span>}</td>
                  <td className="px-4 py-2.5 text-xs text-ink-soft">{s?.nextBooking ? `${s.nextBooking.ref} · ${dt(s.nextBooking.from!)}` : "—"}</td>
                  <td className="px-4 py-2.5">
                    <form action={vehicleStatusAction}>
                      <input type="hidden" name="id" value={v.id} />
                      <input type="hidden" name="status" value={v.status === "MAINTENANCE" ? "ACTIVE" : "MAINTENANCE"} />
                      <button className="text-xs text-aegean underline">{v.status === "MAINTENANCE" ? t("Aktif yap", "Set active") : t("Bakıma al", "Send to maintenance")}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="space-y-6">
        <section className="rounded-2xl bg-paper p-5">
          <h2 className="text-lg font-bold">{t("Blokaj ekle", "Add block")}</h2>
          <p className="text-sm text-ink-soft">{t("Servis, muayene, kaza: araç bu aralıkta kiralanamaz.", "Service, inspection, accident: the car cannot be rented in this range.")}</p>
          <ActionForm action={blockAction} submit={t("Blokaj ekle", "Add block")} className="mt-3 space-y-3">
            <select name="vehicleId" className="field" aria-label={t("Araç", "Car")}>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate} — {v.model.make} {v.model.model}</option>)}</select>
            <div className="flex gap-2"><input type="date" name="startDate" defaultValue={today} className="field" aria-label={t("Başlangıç", "Start")} /><input type="time" name="startTime" defaultValue="09:00" className="field !w-28" aria-label={t("Saat", "Time")} /></div>
            <div className="flex gap-2"><input type="date" name="endDate" defaultValue={today} className="field" aria-label={t("Bitiş", "End")} /><input type="time" name="endTime" defaultValue="18:00" className="field !w-28" aria-label={t("Saat", "Time")} /></div>
            <input name="reason" placeholder={t("Sebep (ör. periyodik bakım)", "Reason (e.g. scheduled service)")} className="field" required />
          </ActionForm>
        </section>
        <section className="rounded-2xl bg-paper p-5">
          <h2 className="text-lg font-bold">{t("Aktif ve gelecek blokajlar", "Active and upcoming blocks")}</h2>
          {blocks.length === 0 ? <p className="mt-2 text-sm text-ink-soft">{t("Blokaj yok.", "No blocks.")}</p> : (
            <ul className="mt-2 divide-y divide-ink/8 text-sm">
              {blocks.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-3 py-2">
                  <span><b>{k.vehicle.plate}</b> {k.reason}<br /><span className="text-ink-soft">{dt(k.startAt)} – {dt(k.endAt)}</span></span>
                  <form action={deleteBlockAction}><input type="hidden" name="id" value={k.id} /><button className="text-xs text-alert underline">{t("Kaldır", "Remove")}</button></form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
