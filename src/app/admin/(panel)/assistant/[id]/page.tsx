import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/auth";
import { transcript, usd } from "@/server/chat/admin";
import { dtf } from "../../../format";
import { adminI18n } from "../../../i18n";

export default function TranscriptPage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-ink-soft">Yükleniyor… / Loading…</p>}>
      <Inner params={props.params} />
    </Suspense>
  );
}

async function Inner({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin.role !== "owner") notFound();
  const s = await transcript((await params).id);
  if (!s) notFound();
  const { t, lang } = await adminI18n();
  const dt = (x: Date | string) => dtf(x, lang);
  return (
    <div className="max-w-3xl">
      <Link href="/admin/assistant" className="text-sm text-aegean">← {t("Asistan", "Assistant")}</Link>
      <h1 className="mt-2 text-2xl font-extrabold">{t("Sohbet", "Chat")}</h1>
      <p className="mt-1 text-sm text-ink-soft">{dt(s.createdAt)} · {s.locale.toUpperCase()} · {s.page ?? "—"} · {s.messages} {t("mesaj", "messages")} · {usd(s.costUsd)}</p>
      <ol className="mt-6 space-y-3">
        {s.log.map((m) => (
          <li key={m.id} className={`rounded-2xl p-4 text-sm ${m.role === "user" ? "ml-10 bg-aegean/10" : "mr-10 bg-paper"}`}>
            <p className="whitespace-pre-line break-words">{m.text}</p>
            <p className="mt-2 text-xs text-ink-soft">{m.role === "user" ? t("Müşteri", "Customer") : t("Asistan", "Assistant")} · {dt(m.createdAt)}{m.tools.length > 0 && ` · ${t("araçlar", "tools")}: ${m.tools.join(", ")}`}{m.unanswered && t(" · yanıtlanamadı", " · unanswered")}</p>
          </li>
        ))}
      </ol>
      {s.requests.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-bold">{t("Talepler", "Requests")}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {s.requests.map((r) => <li key={r.id} className="rounded-xl bg-paper p-3">{r.kind} · {r.status} · {r.name} · {r.phone} · {r.details}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}
