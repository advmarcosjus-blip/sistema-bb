// Barbosa e Biondi Advogados · leitura do Google Agenda (só leitura)
// Recebe o "endereço secreto no formato iCal" de uma agenda do Google, busca os eventos
// e devolve as ocorrências (inclusive as repetidas) com data e hora de Brasília.
// Só aceita links do próprio Google Agenda e só responde a quem está logado no sistema.
import { createClient } from "npm:@supabase/supabase-js@2";
import ICAL from "npm:ical.js@1.5.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const TZ = "America/Sao_Paulo";
const MAX_BYTES = 8_000_000, MAX_OCOR = 3000;

// data e hora em Brasília de um instante
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function emBrasilia(d: Date) {
  const p: Record<string, string> = {}; for (const x of fmt.formatToParts(d)) p[x.type] = x.value;
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const somaDias = (s: string, n: number) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function linkValido(u: string) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && x.hostname === "calendar.google.com" && x.pathname.startsWith("/calendar/ical/") && x.pathname.endsWith(".ics") && !x.username && !x.password && !x.port;
  } catch { return false; }
}

// transforma o texto .ics nas ocorrências entre "de" e "ate" (AAAA-MM-DD, horário de Brasília)
export function ocorrencias(texto: string, de: string, ate: string) {
  const comp = new ICAL.Component(ICAL.parse(texto));
  for (const tz of comp.getAllSubcomponents("vtimezone")) { try { ICAL.TimezoneService.register(tz); } catch { /* fuso repetido */ } }
  const vevs = comp.getAllSubcomponents("vevent");
  const mestres = new Map<string, any>(), excecoes: any[] = [];
  for (const v of vevs) { const ev = new ICAL.Event(v); if (ev.isRecurrenceException()) excecoes.push(ev); else mestres.set(ev.uid, ev); }
  for (const ex of excecoes) { const m = mestres.get(ex.uid); if (m) m.relateException(ex); else mestres.set(ex.uid + "#" + ex.recurrenceId, ex); }

  const saida: any[] = [];
  const add = (item: any, ini: any, fim: any, uid: string) => {
    if (String(item.component.getFirstPropertyValue("status") || "").toUpperCase() === "CANCELLED") return;
    const base = { titulo: String(item.summary || "(sem título)"), local: String(item.location || ""), descricao: String(item.description || "") };
    if (ini.isDate) {   // dia todo: aparece em cada dia (até 31), sem fuso
      const d0 = iso(ini.year, ini.month, ini.day);
      const dFim = fim && fim.isDate ? iso(fim.year, fim.month, fim.day) : somaDias(d0, 1);
      let n = 0; for (let d = d0; d < dFim && n < 31; d = somaDias(d, 1), n++) if (d >= de && d <= ate) saida.push({ ...base, uid: uid + "@" + d, data: d, hora: "", hora_fim: "", dia_todo: true });
      return;
    }
    const a = emBrasilia(ini.toJSDate()), b = fim ? emBrasilia(fim.toJSDate()) : null;
    if (a.data < de || a.data > ate) return;
    saida.push({ ...base, uid: uid + "@" + a.data + "T" + a.hora, data: a.data, hora: a.hora, hora_fim: b && b.data === a.data ? b.hora : "", dia_todo: false });
  };
  const limite = ICAL.Time.fromDateString(somaDias(ate, 1));
  for (const [uid, ev] of mestres) {
    if (!ev.startDate) continue;
    if (!ev.isRecurring()) { add(ev, ev.startDate, ev.endDate, uid); continue; }
    const it = ev.iterator(); let t, n = 0;
    while ((t = it.next()) && n < MAX_OCOR) {
      if (t.compare(limite) > 0) break;
      n++;
      const det = ev.getOccurrenceDetails(t);
      add(det.item, det.startDate, det.endDate, uid);
    }
    if (saida.length > MAX_OCOR) break;
  }
  return saida.sort((x, y) => (x.data + (x.hora || "")).localeCompare(y.data + (y.hora || ""))).slice(0, MAX_OCOR);
}

if (typeof Deno !== "undefined") Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // só para quem está logado no sistema
    const auth = req.headers.get("Authorization") || "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ erro: "Entre no sistema de novo." }, 401);

    const body = await req.json();
    const url = String(body.url || "").trim();
    if (!linkValido(url)) return json({ erro: "O link precisa ser o endereço secreto no formato iCal do Google Agenda (https://calendar.google.com/calendar/ical/.../basic.ics)." }, 400);

    const hoje = emBrasilia(new Date()).data;
    const de = /^\d{4}-\d{2}-\d{2}$/.test(body.de || "") ? body.de : somaDias(hoje, -62);
    const ate = /^\d{4}-\d{2}-\d{2}$/.test(body.ate || "") ? body.ate : somaDias(hoje, 400);

    const ctl = new AbortController(); const tmr = setTimeout(() => ctl.abort(), 15000);
    let r: Response;
    try { r = await fetch(url, { signal: ctl.signal, redirect: "error" }); } finally { clearTimeout(tmr); }
    if (r.status === 404 || r.status === 403) return json({ erro: "O Google não encontrou essa agenda. Confira o link (se você gerou um novo endereço secreto, o antigo deixa de valer)." }, 400);
    if (!r.ok) return json({ erro: `O Google respondeu com erro (${r.status}). Tente de novo em instantes.` }, 502);
    const texto = await r.text();
    if (texto.length > MAX_BYTES) return json({ erro: "A agenda é grande demais para ler." }, 413);
    if (!texto.includes("BEGIN:VCALENDAR")) return json({ erro: "O link não devolveu uma agenda válida." }, 400);

    const nome = (texto.match(/^X-WR-CALNAME:(.*)$/m)?.[1] || "").trim();
    return json({ ok: true, nome, de, ate, eventos: ocorrencias(texto, de, ate) });
  } catch (e) {
    return json({ erro: "Não foi possível ler o Google Agenda agora." + (e && (e as Error).name === "AbortError" ? " O Google demorou para responder." : "") }, 500);
  }
});
