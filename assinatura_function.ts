// Barbosa e Biondi Advogados · assinatura eletrônica própria
// Função pública: o signatário só acessa os próprios documentos pelo token do link exclusivo.
// Um link pode reunir vários documentos (mesmo "lote"): o cliente assina uma vez e cada documento
// sai em PDF separado, com seu próprio código de verificação e sua própria página de registro.
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb, degrees } from "npm:pdf-lib@1.17.1";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(URL_SB, SERVICE);
const BUCKET = "assinaturas";
const SITE = "https://sistema.barbosaebiondi.adv.br/";
const ESCRITORIO = "Barbosa e Biondi Advogados";
// e-mail que envia o código de confirmação (Gmail com "senha de app"): segredos da função no Supabase
// (ASSINATURA_EMAIL/ASSINATURA_SENHA_APP ou os já usados pelo sistema, GMAIL_USER/GMAIL_APP_PASS)
const MAIL_USER = (Deno.env.get("ASSINATURA_EMAIL") || Deno.env.get("GMAIL_USER") || "").trim();
const MAIL_PASS = (Deno.env.get("ASSINATURA_SENHA_APP") || Deno.env.get("GMAIL_APP_PASS") || "").replace(/\s+/g, "");
const MAIL_OK = !!(MAIL_USER && MAIL_PASS);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const so = (s: string) => (s || "").replace(/\D/g, "");
const quando = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium" }) + " (horário de Brasília)";
const seguro = (s: string) => (s || "").normalize("NFC").replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”•…]/g, "?");
const cpfFmt = (c: string) => { const d = so(c); return d.length === 11 ? `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}` : c; };
const mascEmail = (e: string) => { const [u, d] = String(e || "").split("@"); return d ? (u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "*".repeat(Math.min(6, u.length - 2))) + "@" + d : ""; };
async function sha256(buf: Uint8Array) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const sha256Txt = (s: string) => sha256(new TextEncoder().encode(s));
function ipDe(req: Request) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "não identificado";
}
async function urlAssinada(path: string, seg = 1800) {
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, seg);
  return data?.signedUrl || null;
}
// imagem enviada pela página (data URL) → bytes; null se vazia ou inválida
function dataUrl(s: unknown, max = 4_000_000): { bytes: Uint8Array; tipo: "jpg" | "png" } | null {
  const v = String(s || "");
  const m = v.match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/);
  if (!m || v.length > max) return null;
  try { return { bytes: Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), tipo: m[1] === "png" ? "png" : "jpg" }; } catch { return null; }
}
const NOME_EV: Record<string, string> = {
  criado: "Documento enviado para assinatura", visualizou: "Documento aberto pelo signatário", codigo_enviado: "Código de confirmação enviado por e-mail",
  tentativa_recusada: "Tentativa recusada", assinou: "Documento assinado", cancelado: "Solicitação cancelada", onedrive: "Copiado para o OneDrive",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const acao = body.acao;
    const ip = ipDe(req), ua = (req.headers.get("user-agent") || "").slice(0, 300);

    // ---------- verificação pública (código impresso no documento) ----------
    if (acao === "verificar") {
      const codigo = String(body.codigo || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!codigo) return json({ erro: "Informe o código." }, 400);
      const { data: a } = await admin.from("assinaturas").select("titulo,status,signatario_nome,assinado_em,hash_original,hash_assinado").eq("codigo", codigo).maybeSingle();
      if (!a) return json({ encontrado: false });
      const hash = String(body.hash || "").toLowerCase();
      return json({
        encontrado: true, titulo: a.titulo, status: a.status, signatario: a.signatario_nome, assinado_em: a.assinado_em,
        hash_assinado: a.hash_assinado, confere: hash ? hash === a.hash_assinado : null, e_original: hash ? hash === a.hash_original : null,
      });
    }

    const token = String(body.token || "");
    if (token.length < 30) return json({ erro: "Link inválido." }, 400);
    const { data: a } = await admin.from("assinaturas").select("*").eq("token", token).maybeSingle();
    if (!a) return json({ erro: "Link inválido ou já removido." }, 404);

    // documentos do mesmo link (lote); sem lote, só o próprio
    let docs = [a];
    if (a.lote) {
      const { data: l } = await admin.from("assinaturas").select("*").eq("lote", a.lote).order("ordem", { ascending: true });
      if (l && l.length) docs = l;
    }
    const pendentes = docs.filter((d) => d.status === "pendente");
    const expirado = pendentes.length > 0 && new Date(a.expira_em) < new Date();
    const statusGeral = pendentes.length ? (expirado ? "expirado" : "pendente") : docs.some((d) => d.status === "assinado") ? "assinado" : "cancelado";
    // exigências: se QUALQUER documento do link exige, o link inteiro exige (nunca afrouxa por diferença entre linhas)
    const todos = docs.filter((d) => d.status !== "cancelado");
    const pedeSelfie = todos.some((d) => !!d.exige_selfie), pedeDoc = todos.some((d) => !!d.exige_doc);
    const exigeCodigo = todos.some((d) => !!d.exige_codigo);
    const pedeCodigo = exigeCodigo;
    // código exigido mas e-mail do escritório não configurado: bloqueia em vez de deixar assinar sem o código
    if (exigeCodigo && !MAIL_OK && (acao === "abrir" || acao === "assinar" || acao === "enviar_codigo")) {
      return json({ erro: "Assinatura temporariamente indisponível: o envio do código por e-mail não está configurado. Fale com o escritório.", indisponivel: true }, 503);
    }
    // e-mail do código: o que o escritório cadastrou; se ficou em branco, o próprio cliente informa na hora de assinar
    const emailFixo = String(a.signatario_email || "").trim().toLowerCase();
    const emailValido = (e: string) => e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
    const emailDoCliente = () => String(body.email || "").trim().toLowerCase();
    // o código fica amarrado ao e-mail para onde foi enviado
    const hashCodigo = (cod: string, email: string) => sha256Txt(emailFixo ? cod + ":" + a.id : cod + ":" + a.id + ":" + email);
    const evDe = (d: any) => (Array.isArray(d.eventos) ? d.eventos : []);
    // acrescenta um evento a todos os documentos pendentes do link e grava
    const registrar = async (ev: Record<string, unknown>, extraA: Record<string, unknown> = {}) => {
      for (const d of pendentes) {
        const eventos = evDe(d).concat([ev]); d.eventos = eventos;
        await admin.from("assinaturas").update(d.id === a.id ? { eventos, ...extraA } : { eventos }).eq("id", d.id);
      }
      if (!pendentes.some((d) => d.id === a.id) && Object.keys(extraA).length) await admin.from("assinaturas").update(extraA).eq("id", a.id);
    };

    // ---------- abrir ----------
    if (acao === "abrir") {
      const ult = evDe(a)[evDe(a).length - 1];
      if (statusGeral === "pendente" && !(ult && ult.e === "visualizou" && ult.ip === ip && Date.now() - new Date(ult.t).getTime() < 10 * 60 * 1000)) {
        await registrar({ t: new Date().toISOString(), e: "visualizou", ip, ua });
      }
      const mostra = statusGeral === "pendente" || statusGeral === "assinado";   // cancelado/expirado: não entrega o arquivo
      const lista = [];
      for (const d of docs) {
        if (d.status === "cancelado") continue;
        lista.push({
          titulo: d.titulo, status: d.status, codigo: d.codigo, assinado_em: d.assinado_em,
          pdf: mostra ? await urlAssinada(d.status === "assinado" && d.arquivo_assinado ? d.arquivo_assinado : d.arquivo_original) : null,
        });
      }
      return json({
        titulo: lista.length > 1 ? `${lista.length} documentos` : (lista[0]?.titulo || a.titulo), status: statusGeral,
        signatario: a.signatario_nome, escritorio: ESCRITORIO,
        pede_cpf: !!a.signatario_cpf, pede_nasc: !!a.signatario_nasc, pede_selfie: pedeSelfie, pede_doc: pedeDoc,
        pede_codigo: pedeCodigo, email_codigo: pedeCodigo && emailFixo ? mascEmail(emailFixo) : null, email_informar: pedeCodigo && !emailFixo,
        ancora: a.ancora || a.signatario_nome, codigo: lista[0]?.codigo || a.codigo, assinado_em: lista[0]?.assinado_em || a.assinado_em,
        pdf: lista[0]?.pdf || null, docs: lista, versao: 3,
      });
    }

    if (statusGeral !== "pendente") {
      if (statusGeral === "expirado") return json({ erro: "Este link expirou. Peça um novo ao escritório." }, 410);
      return json({ erro: statusGeral === "assinado" ? "Este documento já foi assinado." : "Esta solicitação foi cancelada." }, 409);
    }

    // ---------- código de confirmação por e-mail ----------
    if (acao === "enviar_codigo") {
      if (!pedeCodigo) return json({ erro: "Este documento não usa código por e-mail." }, 400);
      const para = emailFixo || emailDoCliente();
      if (!emailValido(para)) return json({ erro: "Digite um e-mail válido para receber o código." }, 400);
      if (a.codigo_email_enviado && Date.now() - new Date(a.codigo_email_enviado).getTime() < 55 * 1000) return json({ erro: "Aguarde um minuto para pedir outro código." }, 429);
      const n = new Uint32Array(1); crypto.getRandomValues(n);
      const cod = String(n[0] % 1000000).padStart(6, "0");
      const agora = new Date();
      const titulos = pendentes.map((d) => d.titulo).join(", ");
      try {
        const nodemailer = (await import("npm:nodemailer@6.9.14")).default;   // só carrega quando precisa enviar
        const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: MAIL_USER, pass: MAIL_PASS } });
        await tx.sendMail({
          from: `"${ESCRITORIO}" <${MAIL_USER}>`, to: para,
          subject: `Código para assinar: ${cod}`,
          text: `Olá, ${a.signatario_nome}.\n\nSeu código de confirmação para assinar ${pendentes.length > 1 ? "os documentos" : "o documento"} "${titulos}" é:\n\n${cod}\n\nEle vale por 15 minutos. Se você não pediu este código, ignore esta mensagem.\n\n${ESCRITORIO}`,
        });
      } catch (e) {
        return json({ erro: "Não foi possível enviar o e-mail agora. Tente de novo em instantes." }, 502);
      }
      await registrar({ t: agora.toISOString(), e: "codigo_enviado", ip, ua, para: mascEmail(para) }, {
        codigo_email_hash: await hashCodigo(cod, para), codigo_email_expira: new Date(agora.getTime() + 15 * 60 * 1000).toISOString(), codigo_email_enviado: agora.toISOString(),
      });
      return json({ ok: true, para: mascEmail(para) });
    }

    // ---------- assinar ----------
    if (acao === "assinar") {
      if ((a.tentativas || 0) >= 5) return json({ erro: "Número de tentativas excedido. Fale com o escritório." }, 429);
      if (!body.aceite) return json({ erro: "É preciso concordar com a assinatura eletrônica." }, 400);
      const nome = String(body.nome || "").trim().replace(/\s+/g, " ");
      const falha = async (msg: string) => {
        await registrar({ t: new Date().toISOString(), e: "tentativa_recusada", motivo: msg, ip, ua }, { tentativas: (a.tentativas || 0) + 1 });
        return json({ erro: msg }, 400);
      };
      if (nome.split(" ").length < 2) return falha("Digite seu nome completo.");
      if (a.signatario_cpf && so(body.cpf) !== so(a.signatario_cpf)) return falha("O CPF não confere com o cadastro do escritório.");
      if (a.signatario_nasc && String(body.nasc || "") !== String(a.signatario_nasc)) return falha("A data de nascimento não confere com o cadastro do escritório.");
      if (pedeCodigo) {
        const c = so(body.codigo_email);
        if (!a.codigo_email_hash) return json({ erro: "Peça o código de confirmação no botão \"Enviar código\"." }, 400);
        if (!a.codigo_email_expira || new Date(a.codigo_email_expira) < new Date()) return json({ erro: "O código expirou. Peça um novo." }, 400);
        const emailUsado = emailFixo || emailDoCliente();
        if (!emailValido(emailUsado) || (await hashCodigo(c, emailUsado)) !== a.codigo_email_hash) return falha("O código de confirmação não confere.");
        a.signatario_email = emailUsado;   // e-mail confirmado: vai para o registro de assinatura
      }
      // fotos de identificação: obrigatórias quando o escritório pediu
      const selfie = dataUrl(body.selfie), docF = dataUrl(body.doc_frente), docV = dataUrl(body.doc_verso);
      if (pedeSelfie && !selfie) return json({ erro: "Tire a selfie para continuar." }, 400);
      if (pedeDoc && !docF) return json({ erro: "Fotografe a frente do seu documento." }, 400);
      const img = String(body.imagem || "");
      if (!img.startsWith("data:image/png;base64,") || img.length > 600000) return json({ erro: "Desenhe sua assinatura." }, 400);
      const png = Uint8Array.from(atob(img.split(",")[1]), (c) => c.charCodeAt(0));

      // confere todos os originais antes de mexer em qualquer um
      const origs: Uint8Array[] = [];
      for (const d of pendentes) {
        const { data: orig, error: eDl } = await admin.storage.from(BUCKET).download(d.arquivo_original);
        if (eDl || !orig) return json({ erro: `Não foi possível abrir o documento "${d.titulo}".` }, 500);
        const b = new Uint8Array(await orig.arrayBuffer());
        if ((await sha256(b)) !== d.hash_original) return json({ erro: `O documento "${d.titulo}" foi alterado. Fale com o escritório.` }, 409);
        origs.push(b);
      }

      // guarda as fotos uma vez, na pasta do primeiro documento do link
      const pasta = a.arquivo_original.replace(/[^/]+$/, "");
      const fotos: Record<string, string> = {}; const fotosImg: { rotulo: string; f: { bytes: Uint8Array; tipo: "jpg" | "png" } }[] = [];
      for (const [k, f, rot] of [["selfie", selfie, "Selfie"], ["documento_frente", docF, "Documento (frente)"], ["documento_verso", docV, "Documento (verso)"]] as const) {
        if (!f) continue;
        const caminho = `${pasta}${k}.${f.tipo}`;
        const { error } = await admin.storage.from(BUCKET).upload(caminho, f.bytes, { contentType: f.tipo === "png" ? "image/png" : "image/jpeg", upsert: true });
        if (error) return json({ erro: "Falha ao salvar as fotos de identificação. Tente de novo." }, 500);
        fotos[k] = caminho; fotosImg.push({ rotulo: rot, f });
      }

      const agora = new Date();
      const geo = body.geo && typeof body.geo.lat === "number" ? `${body.geo.lat.toFixed(5)}, ${body.geo.lon.toFixed(5)} (precisão ~${Math.round(body.geo.acc || 0)} m)` : "não autorizada pelo signatário";
      const digitada = body.modo === "digitada";
      const fatores = [
        "Link exclusivo e pessoal enviado ao signatário", a.signatario_cpf ? "Confirmação do CPF" : "", a.signatario_nasc ? "Confirmação da data de nascimento" : "",
        pedeCodigo ? `Código de uso único enviado ao e-mail ${mascEmail(a.signatario_email)}` : "",
        selfie ? "Selfie tirada no momento da assinatura" : "", docF ? "Foto do documento de identidade" : "",
        "Nome completo digitado", digitada ? "Assinatura digitada e escolhida na tela" : "Assinatura desenhada na tela", "Aceite expresso dos termos",
      ].filter(Boolean);
      const posDocs: unknown[] = Array.isArray(body.posicoes_docs) ? body.posicoes_docs : [];
      const evAss = { t: agora.toISOString(), e: "assinou", ip, ua };
      const resultado = [];

      for (let i = 0; i < pendentes.length; i++) {
        const d = pendentes[i];
        const idx = docs.filter((x) => x.status !== "cancelado").findIndex((x) => x.id === d.id);
        const pos = (Array.isArray(posDocs[idx]) ? posDocs[idx] as any[] : (pendentes.length === 1 && Array.isArray(body.posicoes) ? body.posicoes : [])).slice(0, 20);
        const pdf = await PDFDocument.load(origs[i]);
        const f = await pdf.embedFont(StandardFonts.Helvetica), fb = await pdf.embedFont(StandardFonts.HelveticaBold);
        const im = await pdf.embedPng(png);
        const paginas = pdf.getPages();
        const nPagOrig = paginas.length;

        // assinatura sobre o espaço acima do nome, nos blocos de assinatura encontrados pela página do signatário
        for (const p of pos) {
          const pg = paginas[Number(p.page)]; if (!pg) continue;
          const larg = Math.min(170, Math.max(90, Number(p.w) * 1.15 || 140));
          const alt = Math.min(48, larg * im.height / im.width);
          const w2 = alt * im.width / im.height;
          const cx = Number(p.x) + Number(p.w) / 2;
          pg.drawImage(im, { x: cx - w2 / 2, y: Number(p.y) + Number(p.h) + 2, width: w2, height: alt });
        }
        // carimbo lateral em todas as páginas
        const carimbo = seguro(`Assinado eletronicamente por ${nome} em ${agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Código ${d.codigo} · Verifique em ${SITE}verificar.html`);
        for (const pg of paginas) {
          const { width } = pg.getSize();
          pg.drawText(carimbo, { x: width - 14, y: 40, size: 6.5, font: f, color: rgb(0.45, 0.45, 0.45), rotate: degrees(90) });
        }

        // página de registro (trilha de auditoria) própria deste documento
        const eventos = evDe(d).concat([evAss]);
        let pg = pdf.addPage([595.28, 841.89]);
        let y = 790; const M = 50, W = 595.28 - 2 * M;
        const novaPg = () => { pg = pdf.addPage([595.28, 841.89]); y = 790; };
        const linha = (t: string, o: { b?: boolean; s?: number; c?: number } = {}) => {
          const s = o.s || 9.5, fo = o.b ? fb : f; const palavras = seguro(t).split(" "); let l = "";
          const sai = (x: string) => { if (y < 60) novaPg(); pg.drawText(x, { x: M, y, size: s, font: fo, color: rgb(o.c ?? 0.1, o.c ?? 0.1, o.c ?? 0.1) }); y -= s + 4; };
          for (const w of palavras) { const t2 = l ? l + " " + w : w; if (fo.widthOfTextAtSize(t2, s) > W) { sai(l); l = w; } else l = t2; }
          if (l) sai(l);
        };
        const gap = (n = 8) => { y -= n; };
        linha("Registro de assinatura eletrônica", { b: true, s: 16 }); gap(4);
        linha(`${ESCRITORIO} · documento assinado eletronicamente, nos termos da MP 2.200-2/2001 (art. 10, § 2º) e da Lei 14.063/2020 (art. 4º, II).`, { s: 8.5, c: 0.35 }); gap(10);
        linha("Documento", { b: true, s: 11 });
        linha(`Título: ${d.titulo}`);
        linha(`Código de verificação: ${d.codigo}`);
        linha(`Páginas do documento original: ${nPagOrig}`);
        linha(`SHA-256 do original: ${d.hash_original}`, { s: 8 });
        linha(`Verificação: ${SITE}verificar.html?c=${d.codigo}`, { s: 8.5 });
        const outros = pendentes.filter((x) => x.id !== d.id);
        if (outros.length) linha(`Assinado no mesmo ato, pelo mesmo link, com: ${outros.map((x) => `${x.titulo} (código ${x.codigo})`).join("; ")}.`, { s: 8.5, c: 0.3 });
        gap(10);
        linha("Signatário", { b: true, s: 11 });
        linha(`Nome informado: ${nome}`);
        if (a.signatario_cpf) linha(`CPF confirmado: ${cpfFmt(a.signatario_cpf)}`);
        if (a.signatario_contato) linha(`Contato: ${a.signatario_contato}`);
        if (pedeCodigo) linha(`E-mail confirmado por código: ${a.signatario_email}`);
        linha(`Data e hora da assinatura: ${quando(agora)}`);
        linha(`Endereço IP: ${ip}`);
        linha(`Geolocalização: ${geo}`);
        linha(`Dispositivo: ${ua || "não identificado"}`, { s: 8 });
        linha(`Autenticação: ${fatores.join("; ")}.`);
        gap(4);
        const ah = 55, aw = Math.min(220, ah * im.width / im.height);
        if (y - ah < 60) novaPg();
        pg.drawImage(im, { x: M, y: y - ah, width: aw, height: ah }); y -= ah + 6;
        pg.drawLine({ start: { x: M, y }, end: { x: M + 240, y }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6) }); y -= 12;
        linha(digitada ? "Assinatura digitada pelo signatário" : "Assinatura desenhada pelo signatário", { s: 8, c: 0.4 }); gap(10);

        // fotos de identificação
        if (fotosImg.length) {
          linha("Fotos de identificação", { b: true, s: 11 }); gap(2);
          const alt = 150; let x = M;
          if (y - alt - 16 < 60) novaPg();
          for (const fi of fotosImg) {
            try {
              const ft = fi.f.tipo === "png" ? await pdf.embedPng(fi.f.bytes) : await pdf.embedJpg(fi.f.bytes);
              let h = alt, w = h * ft.width / ft.height; if (w > 160) { w = 160; h = w * ft.height / ft.width; }
              if (x + w > M + W) { x = M; y -= alt + 22; if (y - alt - 16 < 60) novaPg(); }
              pg.drawImage(ft, { x, y: y - h, width: w, height: h });
              pg.drawText(seguro(fi.rotulo), { x, y: y - alt - 11, size: 8, font: f, color: rgb(0.4, 0.4, 0.4) });
              x += w + 14;
            } catch { /* foto ilegível: segue sem ela no PDF (o arquivo fica guardado no sistema) */ }
          }
          y -= alt + 34;
        }

        linha("Histórico", { b: true, s: 11 });
        for (const ev of eventos) linha(`${quando(new Date(ev.t))} · ${NOME_EV[ev.e] || ev.e}${ev.ip ? " · IP " + ev.ip : ""}${ev.motivo ? " · " + ev.motivo : ""}`, { s: 8.5 });
        gap(10);
        linha("O código SHA-256 do arquivo assinado fica registrado no sistema do escritório e pode ser conferido na página de verificação: qualquer alteração no arquivo muda esse código.", { s: 8, c: 0.4 });

        pdf.setTitle(seguro(d.titulo)); pdf.setProducer(ESCRITORIO); pdf.setModificationDate(agora);
        const final = await pdf.save();
        const hashFinal = await sha256(final);
        const caminho = d.arquivo_original.replace(/[^/]+$/, "assinado.pdf");
        const { error: eUp } = await admin.storage.from(BUCKET).upload(caminho, final, { contentType: "application/pdf", upsert: true });
        if (eUp) return json({ erro: `Falha ao salvar o documento assinado "${d.titulo}".` }, 500);
        const evid = {
          nome_informado: nome, cpf_confirmado: !!a.signatario_cpf, nasc_confirmada: !!a.signatario_nasc, email_confirmado: pedeCodigo ? a.signatario_email : null,
          ip, ua, geo: body.geo || null, posicoes: pos.length, tela: body.tela || null, modo: digitada ? "digitada" : "desenhada", estilo: body.estilo || null,
          fotos, lote: a.lote || null,
        };
        await admin.from("assinaturas").update({ status: "assinado", assinado_em: agora.toISOString(), arquivo_assinado: caminho, hash_assinado: hashFinal, evidencias: evid, eventos, ...(pedeCodigo ? { signatario_email: a.signatario_email } : {}) })
          .eq("id", d.id).eq("status", "pendente");
        resultado.push({ titulo: d.titulo, codigo: d.codigo, pdf: await urlAssinada(caminho) });
      }
      return json({ ok: true, docs: resultado, pdf: resultado[0]?.pdf || null, codigo: resultado[0]?.codigo || a.codigo });
    }
    return json({ erro: "Ação inválida." }, 400);
  } catch (e) {
    return json({ erro: String((e as Error)?.message || e) }, 500);
  }
});
