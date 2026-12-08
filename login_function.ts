// Barbosa e Biondi Advogados · entrada no sistema com limite de tentativas
// 5 senhas erradas seguidas no mesmo e-mail: a senha é bloqueada (trocada por uma aleatória)
// e o link para criar uma nova senha é enviado ao e-mail. A contagem zera quando a pessoa entra.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const LIMITE = 5;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const aleatoria = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("") + "Aa1!";
// só volta para o próprio sistema (o Supabase ainda confere a lista de endereços permitidos)
const volta = (u: unknown) => (typeof u === "string" && (/^https:\/\/advmarcosjus-blip\.github\.io\/sistema-bb(-teste)?\/(index\.html)?$/.test(u) || /^https:\/\/sistema\.barbosaebiondi\.adv\.br\/(index\.html)?$/.test(u)) ? u : undefined);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));

    // depois de entrar (inclusive pelo link de nova senha): zera a contagem desse e-mail
    if (body.acao === "ok") {
      const { data: u } = await admin.auth.getUser(req.headers.get("x-user-token") || "");
      if (u?.user?.email) await admin.rpc("login_zerar", { e: u.user.email });
      return json({ ok: true });
    }

    if (body.acao !== "entrar") return json({ erro: "Ação inválida." }, 400);
    const email = String(body.email || "").trim().toLowerCase(), senha = String(body.senha || "");
    if (!/^\S+@\S+\.\S+$/.test(email) || !senha) return json({ erro: "Informe e-mail e senha." }, 400);

    const { data: reg } = await admin.from("login_tentativas").select("falhas,bloqueado").eq("email", email).maybeSingle();
    const cli = createClient(URL_SB, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await cli.auth.signInWithPassword({ email, password: senha });

    if (!r.error && r.data.session) {
      await admin.rpc("login_zerar", { e: email });
      return json({ access_token: r.data.session.access_token, refresh_token: r.data.session.refresh_token });
    }
    const msg = r.error?.message || "";
    if (!/invalid login/i.test(msg)) return json({ erro: msg || "Não foi possível entrar." });

    // já bloqueada: a senha antiga não vale mais; o link já foi enviado
    if (reg?.bloqueado) return json({ bloqueado: true });

    const { data: falhas } = await admin.rpc("login_falha", { e: email });
    const n = Number(falhas) || 0;
    if (n < LIMITE) return json({ erro: "senha", restantes: LIMITE - n });

    // 5ª tentativa errada: bloqueia a senha e manda o link de nova senha
    const { data: uid } = await admin.rpc("uid_por_email", { e: email });
    if (uid) {
      await admin.auth.admin.updateUserById(String(uid), { password: aleatoria() });
      await admin.auth.resetPasswordForEmail(email, { redirectTo: volta(body.volta) });
    }
    await admin.from("login_tentativas").update({ bloqueado: true, bloqueado_em: new Date().toISOString() }).eq("email", email);
    return json({ bloqueado: true, agora: true });
  } catch (e) {
    return json({ erro: String((e as Error)?.message || e) }, 500);
  }
});
