import { Suspense } from "react";
import Image from "next/image";
import { setLangAction } from "../actions";
import { adminI18n } from "../i18n";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}

async function Inner() {
  const { t, lang } = await adminI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-[var(--radius-panel)] bg-paper p-8 shadow-[0_18px_40px_-24px_rgba(13,52,64,.35)]">
        <Image src="/brand/atoll-logo.png" alt="Atoll Rent a Car" width={318} height={141} className="mx-auto h-16 w-auto" priority />
        <h1 className="mt-6 text-center text-2xl font-bold">{t("Yönetim paneli", "Admin panel")}</h1>
        <LoginForm labels={{ email: t("E-posta", "E-mail"), password: t("Şifre", "Password"), submit: t("Giriş yap", "Sign in"), pending: t("Giriş yapılıyor…", "Signing in…") }} />
        <LangSwitch lang={lang} />
      </div>
    </div>
  );
}

export function LangSwitch({ lang }: { lang: "tr" | "en" }) {
  return (
    <form action={setLangAction} className="mt-5 flex justify-center gap-3 text-sm">
      {(["tr", "en"] as const).map((l) => (
        <button key={l} name="lang" value={l} aria-current={lang === l} className={lang === l ? "font-bold text-ink" : "text-aegean underline"}>{l === "tr" ? "Türkçe" : "English"}</button>
      ))}
    </form>
  );
}
