import { cookies } from "next/headers";

export type Lang = "tr" | "en";
export const LANG_COOKIE = "atoll_admin_lang";

/** Panel language from the cookie (default Turkish). Call only inside dynamic (Suspense) server code. */
export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "en" ? "en" : "tr";
}

/** Returns a picker `t(turkish, english)` plus the language code. */
export async function adminI18n() {
  const lang = await getLang();
  return { lang, t: (tr: string | readonly [string, string], en?: string): string => { const [a, b] = typeof tr === "string" ? [tr, en ?? tr] : tr; return lang === "en" ? b : a; } };
}
