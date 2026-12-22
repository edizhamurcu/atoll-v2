import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/auth";
import { logoutAction, setLangAction } from "../actions";
import { adminI18n } from "../i18n";

const NAV = [
  ["/admin", "Bugün", "Today"],
  ["/admin/bookings", "Rezervasyonlar", "Bookings"],
  ["/admin/bookings/new", "Yeni rezervasyon", "New booking"],
  ["/admin/calendar", "Takvim", "Calendar"],
  ["/admin/fleet", "Filo", "Fleet"],
  ["/admin/reviews", "Yorumlar", "Reviews"],
  ["/admin/service", "Servis", "Service"],
  ["/admin/sales", "Satılık araçlar", "Cars for sale"],
  ["/admin/assistant", "Asistan", "Assistant"],
] as const;

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-10 text-ink-soft">Yükleniyor… / Loading…</div>}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const { t, lang } = await adminI18n();
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_1fr]">
      <aside className="border-b border-ink/10 bg-paper md:min-h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href="/admin"><Image src="/brand/atoll-logo.png" alt="Atoll" width={318} height={141} className="h-10 w-auto" /></Link>
          <form action={setLangAction} className="flex gap-2 text-xs md:hidden">
            {(["tr", "en"] as const).map((l) => <button key={l} name="lang" value={l} aria-current={lang === l} className={lang === l ? "font-bold" : "text-aegean underline"}>{l.toUpperCase()}</button>)}
          </form>
          <nav aria-label={t("Yönetim", "Administration")} className="flex gap-1 overflow-x-auto md:mt-8 md:flex-col">
            {NAV.filter(([href]) => admin.role === "owner" || href !== "/admin/assistant").map(([href, tr, en]) => (
              <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-stone hover:text-ink">{t(tr, en)}</Link>
            ))}
          </nav>
        </div>
        <div className="hidden border-t border-ink/10 p-4 text-sm md:block">
          <p className="font-medium">{admin.name}</p>
          <p className="text-ink-soft">{admin.role === "owner" ? t("Yönetici", "Owner") : t("Personel", "Staff")}</p>
          <form action={setLangAction} className="mt-3 flex gap-3">
            {(["tr", "en"] as const).map((l) => <button key={l} name="lang" value={l} aria-current={lang === l} className={lang === l ? "font-bold" : "text-aegean underline"}>{l.toUpperCase()}</button>)}
          </form>
          <form action={logoutAction}><button className="mt-3 text-aegean underline">{t("Çıkış", "Sign out")}</button></form>
        </div>
      </aside>
      <div className="min-w-0 p-5 md:p-8">{children}</div>
    </div>
  );
}
