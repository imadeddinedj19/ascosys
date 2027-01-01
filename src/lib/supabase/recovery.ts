import { createServerClient, type CookieOptions } from "@supabase/ssr";

export const recoveryURL = "https://ascosys.vercel.app/login/reset";
const key = "asco-recovery";

type Jar = {
  getAll(): { name: string; value: string }[];
  set(name: string, value: string, options: CookieOptions): void;
};

export function recoveryClient(url: string, anonKey: string, jar: Jar) {
  // Never read or overwrite the user's regular CRM cookie.
  const getAll = () => jar.getAll().filter(c => c.name.startsWith(key));
  function write(name: string, value: string, maxAge: number) {
    jar.set(name, value, { path: "/login", httpOnly: true, secure: true, sameSite: "lax", maxAge });
  }
  const { auth } = createServerClient(url, anonKey, {
    cookieOptions: { name: key },
    cookies: {
      getAll,
      setAll(changes) {
        for (const { name, value } of changes) {
          write(name, value, !value ? 0 : name.includes("code-verifier") ? 3600 : 600);
        }
      },
    },
  });
  const clear = () => getAll().forEach(c => write(c.name, "", 0));

  return {
    clear,
    async request(email: string) {
      if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
      clear();
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: recoveryURL });
      // Do not disclose account-specific errors, including mailer restrictions.
      return error && (error.status === 0 || (error.status ?? 500) >= 500) ? "offline" : "sent";
    },
    async verify(code: string) {
      if (typeof code !== "string" || !/^[a-zA-Z0-9_-]{20,256}$/.test(code) ||
          !getAll().some(c => c.name === key + "-code-verifier")) return null;
      const { data, error } = await auth.exchangeCodeForSession(code);
      if (error || !data.user?.email || !data.session) {
        clear();
        return null;
      }
      return { id: data.user.id, email: data.user.email };
    },
    async change(id: string, password: string, confirm: string) {
      if (typeof password !== "string" || password.length < 12 || password !== confirm) return "weak";
      const { data, error } = await auth.getUser();
      if (error || !data.user || data.user.id !== id) return "invalid";
      const result = await auth.updateUser({ password });
      if (result.error) return result.error.status === 422 ? "weak" : "invalid";
      try {
        const logout = await auth.signOut({ scope: "global" });
        return logout.error ? "partial" : "done";
      } catch {
        return "partial";
      } finally {
        clear();
      }
    },
  };
}
