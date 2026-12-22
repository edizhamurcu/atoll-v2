import { Suspense } from "react";
import Link from "next/link";
import { dashboard } from "@/server/admin/ops";
import { dtf, tmf, StatusBadge } from "../format";
import { adminI18n } from "../i18n";

export default function Dashboard() {
  return (
    <Suspense fallback={<p className="text-ink-soft">Yükleniyor… / Loading…</p>}>
      <Inner />
    </Suspense>
  );
}

async function Inner() {
  const d = await dashboard();
  const { t, lang } = await adminI18n();
  const dt = (x: Date | string) => dtf(x, lang), tm = (x: Date | string) => tmf(x, lang);
  const stats = [
    [t("Müsait araç", "Available cars"), d.counts.available, "text-aegean"],
    [t("Kirada", "On rent"), d.counts.on_rent, "text-ink"],
    [t("Bakımda", "In maintenance"), d.counts.maintenance, "text-alert"],
    [t("7 gün içinde teslim", "Pick-ups in next 7 days"), d.upcoming, "text-ink"],
  ] as const;
  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t("Bugün", "Today")}</h1>
      <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([k, v, c]) => (
          <div key={k} className="rounded-2xl bg-paper p-4">
            <dt className="text-sm text-ink-soft">{k}</dt>
            <dd className={`font-display text-3xl font-extrabold ${c}`}>{v}</dd>
          </div>
        ))}
      </dl>
      {d.pending > 0 && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><Link href="/admin/bookings?status=PENDING_PAYMENT" className="underline">{d.pending} {t("rezervasyon ödeme bekliyor", "booking(s) awaiting payment")}</Link></p>}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Board title={t(`Teslim edilecek (${d.pickups.length})`, `Pick-ups today (${d.pickups.length})`)} rows={d.pickups.map((b) => ({ ref: b.ref, time: tm(b.pickupAt), who: `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`, car: `${b.model.make} ${b.model.model} · ${b.vehicle.plate}`, where: b.deliveryZone ? `${t("Teslimat", "Delivery")}: ${b.deliveryAddress ?? b.deliveryZone.name}` : b.pickupLocation.address, status: b.status }))} />
        <Board title={t(`İade alınacak (${d.returns.length})`, `Returns today (${d.returns.length})`)} rows={d.returns.map((b) => ({ ref: b.ref, time: tm(b.returnAt), who: `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`, car: `${b.model.make} ${b.model.model} · ${b.vehicle.plate}`, where: b.returnLocation.address, status: b.status }))} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <List title={t(`Yeni rezervasyonlar (son 7 gün, ${d.recent.length})`, `New bookings (last 7 days, ${d.recent.length})`)} rows={d.recent.map((b) => ({ ref: b.ref, when: `${t("Oluşturuldu", "Created")} ${dt(b.createdAt)}`, who: `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`, car: `${b.model.make} ${b.model.model} · ${b.vehicle.plate}`, range: `${dt(b.pickupAt)} → ${dt(b.returnAt)}`, status: b.status }))} />
        <List title={t(`Önümüzdeki 7 gün teslimler (${d.soon.length})`, `Pick-ups in the next 7 days (${d.soon.length})`)} rows={d.soon.map((b) => ({ ref: b.ref, when: dt(b.pickupAt), who: `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`, car: `${b.model.make} ${b.model.model} · ${b.vehicle.plate}`, range: `${t("İade", "Return")} ${dt(b.returnAt)}`, status: b.status }))} />
      </div>
    </div>
  );
}

async function List({ title, rows }: { title: string; rows: { ref: string; when: string; who: string; car: string; range: string; status: string }[] }) {
  const { t } = await adminI18n();
  return (
    <section className="rounded-2xl bg-paper p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-ink-soft">{t("Kayıt yok.", "No records.")}</p> : (
        <ul className="mt-3 divide-y divide-ink/8">
          {rows.map((r) => (
            <li key={r.ref} className="py-3 text-sm">
              <Link href={`/admin/bookings/${r.ref}`} className="font-semibold hover:text-aegean">{r.who.trim() || r.ref}</Link> <StatusBadge s={r.status} />
              <p className="text-ink-soft">{r.car}</p>
              <p className="text-ink-soft">{r.when} · {r.range}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function Board({ title, rows }: { title: string; rows: { ref: string; time: string; who: string; car: string; where: string; status: string }[] }) {
  const { t } = await adminI18n();
  return (
    <section className="rounded-2xl bg-paper p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-ink-soft">{t("Bugün için kayıt yok.", "Nothing today.")}</p> : (
        <ul className="mt-3 divide-y divide-ink/8">
          {rows.map((r) => (
            <li key={r.ref} className="flex gap-4 py-3">
              <span className="w-14 shrink-0 font-display text-lg font-bold tabular-nums">{r.time}</span>
              <div className="min-w-0 text-sm">
                <Link href={`/admin/bookings/${r.ref}`} className="font-semibold hover:text-aegean">{r.who || r.ref}</Link> <StatusBadge s={r.status} />
                <p className="text-ink-soft">{r.car}</p>
                <p className="truncate text-ink-soft">{r.where}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
