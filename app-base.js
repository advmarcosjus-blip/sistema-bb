/* ================= CONFIGURAÇÃO ================= */
// O mesmo código serve os dois sites: o endereço decide qual banco usar.
const AMB_TESTE = /\/sistema-bb-teste\//.test(location.pathname);
const SUPABASE_URL = AMB_TESTE ? 'https://ayjmjiwzirswvfptmken.supabase.co' : 'https://syqpzjrwjshwrusnbyeo.supabase.co';
const SUPABASE_ANON_KEY = AMB_TESTE ? 'sb_publishable_EFEMtLHcJ4cvn7eRPxTjWQ_ZJg-jF28' : 'sb_publishable_hvIQggVOZrFlMgBtYSr4lg_4nTIgq91';
// chave pública no formato antigo: exigida pela porta de entrada da função "publicacoes" (a mesma usada pelo agendamento das 7h)
const SUPABASE_ANON_JWT = AMB_TESTE ? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF5am1qaXd6aXJzd3ZmcHRta2VuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyODYzMDYsImV4cCI6MjExMTg2MjMwNn0.WvA-Vsg8MGFMBwLp5yaJOzgYKGHKfjPe3EyZmpTJK5w' : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5cXB6anJ3anNod3J1c25ieWVvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMjcyMzYsImV4cCI6MjExMTcwMzIzNn0.YeLi45LbpPKh008oQCK--vA_3sHj34SQuzWesZN5tpg';
if(AMB_TESTE){ document.title='[TESTE] '+document.title; addEventListener('DOMContentLoaded',()=>{ const b=document.createElement('div'); b.textContent='AMBIENTE DE TESTE · dados fictícios'; b.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#c2410c;color:#fff;text-align:center;font:600 12px system-ui;padding:3px;pointer-events:none'; document.body.appendChild(b); }); }
/* ================================================ */

const VEIO_CONVITE = /type=invite/.test(location.hash);
/* Sessão só enquanto o navegador estiver aberto: o login fica guardado na aba (sessionStorage), não no disco.
   Fechou o navegador (todas as abas), pede a senha de novo. Abas abertas ao mesmo tempo compartilham o login entre si. */
const SESSAO_ABA = (() => {
  const ss = window.sessionStorage, bc = 'BroadcastChannel' in window ? new BroadcastChannel('fbb_sessao') : null;
  // logins antigos guardados no disco (antes desta mudança) são apagados: a partir de agora vale só a sessão
  try { Object.keys(localStorage).filter(k=>/^sb-.*-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k)); } catch(e){}
  const esperando = {};
  if(bc) bc.onmessage = ({data:m}) => {
    if(!m) return;
    if(m.t==='pedir'){ const v=ss.getItem(m.k); if(v!=null) bc.postMessage({t:'valor', k:m.k, v, id:m.id}); }
    else if(m.t==='valor'){ const f=esperando[m.id]; if(f){ delete esperando[m.id]; f(m.v); } }
    else if(m.t==='set') ss.setItem(m.k, m.v);
    else if(m.t==='del') ss.removeItem(m.k);
  };
  return {
    getItem(k){ const v=ss.getItem(k); if(v!=null || !bc) return v;
      // aba nova: pergunta às outras abas abertas se já há login
      return new Promise(res=>{ const id=Math.random().toString(36).slice(2); const fim=v2=>{ delete esperando[id]; if(v2!=null) ss.setItem(k,v2); res(v2??null); };
        esperando[id]=fim; bc.postMessage({t:'pedir', k, id}); setTimeout(()=>esperando[id]&&fim(null), 350); }); },
    setItem(k,v){ ss.setItem(k,v); bc?.postMessage({t:'set', k, v}); },
    removeItem(k){ ss.removeItem(k); bc?.postMessage({t:'del', k}); },
  };
})();
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storage: SESSAO_ABA, persistSession: true } });
const $ = s => document.querySelector(s);
// texto como argumento de função dentro de onclick="..." (aspas e barras não quebram o código)
const jsArg = s => esc(JSON.stringify(String(s ?? '')));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// modo discreto (botão de olho): esconde os valores na tela e a aba Passivos; lembrado neste aparelho
const discreto = () => document.body.classList.contains('discreto');
const brl = v => discreto() ? 'R$ •••••' : (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const hoje = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fdata = s => s ? s.split('-').reverse().join('/') : '';
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MES_C = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function addMeses(iso, n){
  const [y,m,d] = iso.split('-').map(Number);
  const t = new Date(y, m-1+n, 1);
  const ult = new Date(t.getFullYear(), t.getMonth()+1, 0).getDate();
  return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(Math.min(d,ult)).padStart(2,'0');
}
const ym = iso => iso ? iso.slice(0,7) : '';
const uuid = () => crypto.randomUUID();
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.style.pointerEvents=''; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2600); }
// aviso com botão "Desfazer" (fica 8 segundos na tela)
function toastDesfazer(msg, fn){ const t=$('#toast'); t.innerHTML=`${esc(msg)} <button type="button" style="margin-left:10px;background:none;border:1px solid #fff8;color:#fff;border-radius:6px;padding:3px 10px;cursor:pointer;font:inherit;font-weight:700">Desfazer</button>`;
  t.style.pointerEvents='auto'; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>{ t.classList.remove('show'); t.style.pointerEvents=''; },10000);
  t.querySelector('button').onclick=async()=>{ clearTimeout(t._h); t.classList.remove('show'); t.style.pointerEvents=''; await fn(); }; }
function lsGet(k,d){ try{ return localStorage.getItem(k) ?? d; }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
/* filtros recolhíveis: a escolha fica guardada por tela */
// no celular os filtros começam recolhidos (preferência separada da do computador)
const fvKey = k => (matchMedia('(max-width:700px)').matches?'fbb_fvm_':'fbb_fv_')+k;
const filtVis = k => lsGet(fvKey(k), matchMedia('(max-width:700px)').matches?'0':'1')!=='0';
// fora: campo de busca que fica sempre à vista, ao lado do botão (dá para buscar com os filtros recolhidos)
function caixaFiltros(k, html, n=0, fora=''){ const v=filtVis(k);
  return `<div class="no-print" style="margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" onclick="togFiltros('${k}',this)" data-n="${n}">${v?'▴ Esconder filtros':'▾ Mostrar filtros'}${n?` · ${n} ativo${n>1?'s':''}`:''}</button>${fora}</div><div id="fbox-${k}" class="${v?'':'hidden'}">${html}</div>`; }
window.togFiltros=(k,b)=>{ const v=!filtVis(k); lsSet(fvKey(k), v?'1':'0'); document.getElementById('fbox-'+k)?.classList.toggle('hidden',!v); const n=+b.dataset.n; b.textContent=(v?'▴ Esconder filtros':'▾ Mostrar filtros')+(n?` · ${n} ativo${n>1?'s':''}`:''); };

const S = {
  user:null, escopo: lsGet('fbb_escopo','pessoal'), view:'painel', area: lsGet('fbb_area','fin'), viewFin:'painel', viewProc:'p_painel',
  mes: hoje().slice(0,7),
  contas:[], categorias:[], clientes:[], processos:[], socios:[], metas:[], favorecidos:[], lanc:[],
  filtro:{}
};

const NAV = [
  {id:'painel', t:'Painel'},
  {id:'lancamentos', t:'Lançamentos'},
  {id:'pendentes', t:'A pagar / receber'},
  {id:'cartoes', t:'Cartões'},
  {id:'orcamento', t:'Orçamento'},
  {id:'metas', t:'Metas'},
  {id:'passivos', t:'Passivos', only:'pessoal', disc:true},
  {sep:'Escritório', only:'escritorio'},
  {id:'honorarios', t:'Honorários', only:'escritorio'},
  {id:'custas', t:'Custas reembolsáveis', only:'escritorio'},
  {id:'notas', t:'Notas fiscais', only:'escritorio'},
  {id:'socios', t:'Divisão entre sócios', only:'escritorio'},
  {sep:'Gestão'},
  {id:'favorecidos', t:'Favorecidos'},
  {id:'relatorios', t:'Relatórios'},
  {id:'cadastros', t:'Contas e categorias'},
];

const CAT_PADRAO = {
  pessoal: {
    receita:['Salário / pró-labore','Distribuição de lucros','Rendimentos','Outras receitas'],
    despesa:['Moradia','Alimentação','Transporte','Saúde','Educação','Lazer','Vestuário','Contas de consumo','Assinaturas','Impostos e taxas','Filhos','Outras despesas']
  },
  escritorio: {
    receita:['Honorários contratuais','Honorários de êxito','Honorários de sucumbência','Consultas','Reembolso de custas','Outras receitas'],
    despesa:['Aluguel','Pessoal e encargos','Impostos (DAS/ISS)','OAB e anuidades','Sistemas e softwares','Material de escritório','Custas processuais','Deslocamentos','Marketing','Contabilidade','Tarifas bancárias','Outras despesas']
  }
};

/* ================= AUTH ================= */
let modoCadastro = false;
$('#lToggle').onclick = e => { e.preventDefault(); modoCadastro=!modoCadastro; $('#lBtn').textContent = modoCadastro?'Criar conta':'Entrar'; $('#lToggle').textContent = modoCadastro?'Já tenho conta':'Criar conta'; $('#lErr').textContent=''; };
// época de Natal (1º de dezembro a 6 de janeiro): vídeo, cores e frases natalinas; depois volta sozinho ao normal
const NATAL=(()=>{ const d=new Date(), m=d.getMonth(); return m===11 || (m===0 && d.getDate()<=6); })();
if(NATAL){ $('#login')?.classList.add('natal'); const v=$('#lmVideo'); if(v) v.poster='fundo-natal.jpg'; }
// vídeo de fundo: só em tela grande (no celular esse painel fica oculto) e sem movimento reduzido
(function(){ const v=$('#lmVideo'); if(!v) return;
  if(matchMedia('(max-width:820px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  v.src=NATAL?'fundo-natal.mp4':'fundo-login.mp4'; v.play().catch(()=>{});
  setInterval(()=>{ const oculto=$('#login').classList.contains('hidden'); if(oculto&&!v.paused) v.pause(); else if(!oculto&&v.paused) v.play().catch(()=>{}); },2000);
})();
// frases da tela de entrada, digitadas e apagadas em sequência
(function(){
  const F=NATAL?['Barbosa & Biondi Advogados deseja a você um Feliz Natal.','Que o Natal renove a esperança, a paz e a união.','Obrigado pela confiança ao longo deste ano.','Boas festas e um próspero Ano Novo!']
    :['Excelência em serviços jurídicos.','Estratégia, técnica e compromisso.','Cada cliente, uma causa tratada com cuidado.','Advocacia com ética e resultado.'];
  const el=$('#lmFrase'); if(el) el.textContent=F[0]; if(!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i=0, n=F[0].length, apagando=false;
  const passo=()=>{
    if($('#login').classList.contains('hidden')) return setTimeout(passo,1500);
    const f=F[i];
    if(!apagando){ el.textContent=f.slice(0,++n); if(n>=f.length){ apagando=true; return setTimeout(passo,2600); } return setTimeout(passo,55); }
    el.textContent=f.slice(0,--n); if(n<=0){ apagando=false; i=(i+1)%F.length; return setTimeout(passo,350); } setTimeout(passo,25);
  };
  n=F[0].length; apagando=true; setTimeout(passo,2600);
})();
// Entrada pelo servidor (função "login"): conta as senhas erradas e, na 5ª seguida, bloqueia a senha e manda o link de nova senha.
// a senha nunca vem preenchida: o campo fica "somente leitura" até a pessoa tocar nele,
// e assim o navegador não coloca a senha guardada sozinho
// endereço da função de login no Supabase (no principal ela foi criada como "swift-handler")
const LOGIN_FN = SUPABASE_URL+'/functions/v1/'+(AMB_TESTE?'login':'swift-handler');
// Medidor de tempo do carregamento: abra o sistema com ?tempo no fim do endereço para ver quanto cada etapa demorou.
const TEMPOS=[]; let T_CLIQUE=null;
const tm = (k,p) => { const t=performance.now(); const fim=x=>{ TEMPOS.push([k+(Array.isArray(x)?` (${x.length})`:''),Math.round(performance.now()-t)]); return x; };
  return Promise.resolve(p).then(fim, e=>{ fim(); throw e; }); };
function mostrarTempos(fase){ if(!/tempo/.test(location.search+location.hash)) return;
  let box=document.getElementById('tempoBox'); if(!box){ box=document.createElement('div'); box.id='tempoBox'; box.style.cssText='position:fixed;right:10px;bottom:10px;z-index:99999;background:#fff;border:2px solid #1d3a7a;border-radius:8px;padding:10px 12px;font:12px/1.5 system-ui;max-height:70vh;overflow:auto;box-shadow:0 4px 18px #0003;min-width:260px'; document.body.appendChild(box); }
  const lin=TEMPOS.map(([k,v])=>`<div style="display:flex;gap:12px;justify-content:space-between"><span>${esc(k)}</span><b style="color:${v>2000?'#b42318':v>800?'#9a6700':'#1a7f37'}">${(v/1000).toFixed(1).replace('.',',')} s</b></div>`).join('');
  const agora=performance.now();
  box.innerHTML=`<b>Tempos de carregamento</b><div style="color:#666;margin-bottom:6px">${esc(fase)} · desde a abertura da página: ${(agora/1000).toFixed(1).replace('.',',')} s${T_CLIQUE!=null?` · desde o clique em Entrar: ${((agora-T_CLIQUE)/1000).toFixed(1).replace('.',',')} s`:''}</div>${lin}<div style="color:#666;margin-top:6px">Tire um print e mande ao Claude. <a href="#" onclick="this.closest('#tempoBox').remove();return false">fechar</a></div>`; }
const limparLogin = () => { const i=$('#lSenha'); i.value=''; i.readOnly=true; };
$('#lSenha').addEventListener('focus', e => { e.target.readOnly=false; });
$('#lSenha').addEventListener('pointerdown', e => { e.target.readOnly=false; });
limparLogin();
async function entrarServidor(email, password){
  let resp;
  try{ resp=await tm('Login: conferir senha no servidor', fetch(LOGIN_FN,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+SUPABASE_ANON_JWT,apikey:SUPABASE_ANON_JWT},body:JSON.stringify({acao:'entrar',email,senha:password,volta:location.origin+location.pathname})})); }
  catch(_){ return null; } // função fora do ar ou não instalada: entra do jeito antigo (ninguém fica sem acesso)
  if(!resp.ok && resp.status!==400) return null;
  const j=await resp.json().catch(()=>({erro:'Resposta inválida do servidor.'}));
  if(j.access_token){ const r=await tm('Login: abrir a sessão', sb.auth.setSession({access_token:j.access_token, refresh_token:j.refresh_token})); return r.error?{erro:r.error.message}:{}; }
  if(j.bloqueado) return {erro: (j.agora?'Você errou a senha 5 vezes e o acesso foi bloqueado. ':'Acesso bloqueado por excesso de tentativas. ')+'Enviamos para '+email+' um link para criar uma nova senha (confira também o spam). Se não chegar, clique em "Esqueci minha senha".'};
  if(j.erro==='senha') return {erro:'E-mail ou senha incorretos. '+(j.restantes===1?'Resta 1 tentativa':'Restam '+j.restantes+' tentativas')+' antes do bloqueio.'};
  return {erro: traduzErro(j.erro||'Não foi possível entrar.')};
}
$('#loginForm').onsubmit = async e => {
  e.preventDefault(); const er=$('#lErr'); er.textContent=''; er.style.color=''; T_CLIQUE=performance.now();
  const email=$('#lEmail').value.trim(), password=$('#lSenha').value; limparLogin();
  if(!email || !password){ er.textContent='Digite o e-mail e a senha.'; return; }
  const b=$('#lBtn'); b.disabled=true;
  try{
    if(!modoCadastro){
      // senha certa: entra direto (rápido). Senha errada: a função do servidor confere de novo e conta a tentativa
      // (na 5ª seguida, bloqueia a senha e manda o link). Senha já bloqueada também cai aqui.
      const r0=await tm('Login: conferir senha', sb.auth.signInWithPassword({email,password}));
      if(!r0.error) return;
      if(/invalid login/i.test(r0.error.message)){ const r=await entrarServidor(email, password); if(r){ if(r.erro) er.textContent=r.erro; return; } }
      er.textContent = traduzErro(r0.error.message); return;
    }
    const r = await sb.auth.signUp({email,password});
    if(r.error){ er.textContent = traduzErro(r.error.message); return; }
    if(modoCadastro && !r.data.session){ er.style.color='var(--ok)'; er.textContent='Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.'; }
  } finally { b.disabled=false; }
};
function traduzErro(m){
  if(/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m)) return 'Confirme o e-mail pelo link recebido antes de entrar.';
  if(/already registered/i.test(m)) return 'Este e-mail já tem conta.';
  return m;
}
/* ícones do menu (desenhados aqui, sem biblioteca externa) */
const ICO = {
"painel": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"5\" rx=\"1\"/><rect x=\"14\" y=\"12\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"3\" y=\"16\" width=\"7\" height=\"5\" rx=\"1\"/>",
"lancamentos": "<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>",
"pendentes": "<path d=\"M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5M16 2v4M8 2v4M3 10h5\"/><circle cx=\"16\" cy=\"16\" r=\"6\"/><path d=\"M16 13.5v2.7l1.8 1.1\"/>",
"cartoes": "<rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/><path d=\"M2 10h20M6 15h4\"/>",
"orcamento": "<path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\"/><path d=\"M22 12A10 10 0 0 0 12 2v10z\"/>",
"metas": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>",
"passivos": "<path d=\"M22 17l-8.5-8.5-5 5L2 7\"/><path d=\"M16 17h6v-6\"/>",
"honorarios": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6\"/>",
"custas": "<path d=\"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z\"/><path d=\"M8 8h8M8 12h8M8 16h5\"/>",
"notas": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\"/><path d=\"M14 2v6h6\"/><path d=\"M16 13H8M16 17H8M10 9H8\"/>",
"socios": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75\"/>",
"favorecidos": "<path d=\"M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6\"/>",
"relatorios": "<path d=\"M3 3v18h18\"/><path d=\"M8 17v-5M13 17V8M18 17v-7\"/>",
"cadastros": "<path d=\"M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5\"/>",
"p_painel": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"5\" rx=\"1\"/><rect x=\"14\" y=\"12\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"3\" y=\"16\" width=\"7\" height=\"5\" rx=\"1\"/>",
"p_clientes": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75\"/>",
"p_atendimentos": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/>",
"p_processos": "<rect x=\"2\" y=\"7\" width=\"20\" height=\"14\" rx=\"2\"/><path d=\"M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/>",
"p_agenda": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/>",
"p_publicacoes": "<path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2\"/><path d=\"M18 14h-8M15 18h-5M10 6h8v4h-8z\"/>",
"p_atos": "<path d=\"M3 3v18h18\"/><path d=\"M7 15l3-4 3 3 5-7\"/><circle cx=\"18\" cy=\"7\" r=\"1.5\"/>",
"p_etiquetas": "<path d=\"M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z\"/><path d=\"M7 7h.01\"/>",
"p_documentos": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\"/><path d=\"M14 2v6h6\"/><path d=\"M12 18v-6M9 15h6\"/>",
"p_contratos": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\"/><path d=\"M14 2v6h6\"/><path d=\"M9 15l2 2 4-4\"/>",
"p_assinaturas": "<path d=\"M12 20h9\"/><path d=\"M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z\"/>",
"p_modelos": "<path d=\"M15 2H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z\"/><path d=\"M15 2v5h5M4 6v14a2 2 0 0 0 2 2h10\"/>",
"p_usuarios": "<circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M3 21v-2a4 4 0 0 1 4-4h4\"/><circle cx=\"18\" cy=\"17\" r=\"3\"/><path d=\"M18 12v2M18 20v2M22 17h-2M16 17h-2\"/>",
"p_config": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z\"/>",
"fin": "<path d=\"M20 7H5a2 2 0 0 1 0-4h13v4\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15V7\"/><path d=\"M16 14h.01\"/>",
"proc": "<path d=\"M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z\"/>",
"pessoal": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1\"/>",
"escritorio": "<rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/><path d=\"M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01\"/>",
"senha": "<circle cx=\"7.5\" cy=\"15.5\" r=\"5.5\"/><path d=\"M21 2l-9.6 9.6M15.5 7.5l3 3L22 7l-3-3\"/>",
"duas": "<path d=\"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z\"/><path d=\"M9 12l2 2 4-4\"/>",
"sair": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9\"/>",
"ponto": "<circle cx=\"12\" cy=\"12\" r=\"3\"/>"
};
const ico = k => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]||ICO.ponto}</svg>`;
// botões fixos da barra lateral: ícone + nome (recolhida, fica só o ícone e o nome vira dica ao passar o mouse)
document.querySelectorAll('.area-switch button,.escopo-switch button').forEach(b=>{ const t=b.textContent.trim(); b.title=t; b.innerHTML=ico(b.dataset.area||b.dataset.esc)+`<span class="lbl">${t}</span>`; });
[['minhaSenha','senha'],['duasEtapas','duas'],['logout','sair']].forEach(([id,k])=>{ const a=document.getElementById(id); if(a){ const t=a.textContent.trim(); a.title=t; a.innerHTML=ico(k)+`<span class="lbl">${t}</span>`; } });
// ao sair, recarrega a página: não fica senha digitada nem dado nenhum na memória
$('#logout').onclick = async () => { limparLogin(); await sb.auth.signOut(); location.reload(); };
/* ===== celular: menu ☰ e tabelas em cartões ===== */
const ehCelular = () => matchMedia('(max-width:700px)').matches;
$('#btnMenu').onclick = () => { if(ehCelular()) document.body.classList.toggle('menu-on'); else { const off=document.body.classList.toggle('side-off'); lsSet('fbb_side',off?'off':'on'); } };
if(lsGet && lsGet('fbb_side')==='off') document.body.classList.add('side-off');
$('#menuBg').onclick = () => document.body.classList.remove('menu-on');
document.querySelector('aside').addEventListener('click', e => { if(e.target.closest('nav a')) setTimeout(()=>document.body.classList.remove('menu-on'),50); });
function rotularTabelas(){
  if(!ehCelular()) return;
  document.querySelectorAll('#view table, #modalBox table').forEach(t=>{
    const ths=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim()); if(!ths.length) return;
    t.querySelectorAll('tbody tr').forEach(tr=>{ let i=0; [...tr.children].forEach(td=>{ if(td.dataset.l===undefined) td.dataset.l=ths[i]||''; i+=Number(td.colSpan)||1; }); });
  });
}
let _rotPend=false;
new MutationObserver(()=>{ if(_rotPend||!ehCelular()) return; _rotPend=true; requestAnimationFrame(()=>{ _rotPend=false; rotularTabelas(); }); }).observe(document.body,{childList:true,subtree:true});
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
$('#lEsqueci').onclick = async e => {
  e.preventDefault(); const email=$('#lEmail').value.trim(); const er=$('#lErr');
  if(!/^\S+@\S+\.\S+$/.test(email)){ er.style.color=''; er.textContent='Digite seu e-mail no campo acima e clique de novo em "Esqueci minha senha".'; return; }
  const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  if(r.error){ er.style.color=''; er.textContent=traduzErro(r.error.message); return; }
  er.style.color='var(--ok)'; er.textContent='Enviamos um link para '+email+'. Abra o e-mail e siga o link para criar a nova senha.';
};
function formSenha(recuperacao){
  abrirModal(`<h3>${recuperacao?'Criar nova senha':'Alterar minha senha'}</h3>
  <p class="muted" style="font-size:13px">Mínimo de 8 caracteres. Use letras e números.</p>
  <label class="f"><span>Nova senha</span><input type="password" id="sN1" autocomplete="new-password"></label>
  <label class="f"><span>Repita a nova senha</span><input type="password" id="sN2" autocomplete="new-password"></label>
  <label class="chk"><input type="checkbox" id="sVer"> Mostrar senha</label>
  <div class="err" id="sErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="sOk">Salvar senha</button></div>`);
  $('#sVer').onchange=()=>{ const t=$('#sVer').checked?'text':'password'; $('#sN1').type=t; $('#sN2').type=t; };
  $('#sOk').onclick=async()=>{
    const a=$('#sN1').value, b=$('#sN2').value;
    if(a.length<8){ $('#sErr').textContent='A senha precisa ter ao menos 8 caracteres.'; return; }
    if(a!==b){ $('#sErr').textContent='As duas senhas não conferem.'; return; }
    $('#sOk').disabled=true;
    const r=await sb.auth.updateUser({password:a});
    $('#sOk').disabled=false;
    if(r.error){ const m=r.error.message;
      $('#sErr').textContent = /different from the old/i.test(m)?'A nova senha precisa ser diferente da atual.'
        : /reauthenticat|recent/i.test(m)?'Por segurança, saia, entre de novo e repita a troca.'
        : /weak|short|least/i.test(m)?'Senha fraca. Use ao menos 8 caracteres com letras e números.' : m; return; }
    modalSujo=false; fecharModal(); toast('Senha alterada.');
  };
}
$('#minhaSenha').onclick = () => formSenha(false);
let recuperandoSenha=false, pedeNovaSenha=false;
/* ===== Verificação em duas etapas (código do aplicativo autenticador) =====
   Quem ativou: depois da senha, o sistema pede o código de 6 dígitos. O próprio banco recusa os dados
   até o código ser confirmado (migracao_53), então pular esta tela não adianta. */
const nivelSessao = s => { try{ return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).aal||'aal1'; }catch(_){ return 'aal1'; } };
const precisaCodigo = s => nivelSessao(s)!=='aal2' && (s.user?.factors||[]).some(f=>f.factor_type==='totp' && f.status==='verified');
function telaCodigo(on){
  $('#mfaForm').classList.toggle('hidden',!on); $('#loginForm').classList.toggle('hidden',on); $('#lSub').classList.toggle('hidden',on);
  if(on){ $('#mfaErr').textContent=''; $('#mfaCod').value=''; setTimeout(()=>$('#mfaCod').focus(),50); }
}
const erroCodigo = e => /invalid|incorrect|expired/i.test(e?.message||'') ? 'Código incorreto ou vencido. Digite o código que está aparecendo agora no aplicativo.'
  : /too many|rate/i.test(e?.message||'') ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' : (e?.message||'Não foi possível conferir o código.');
// confere o código em cada aplicativo cadastrado da pessoa (normalmente é um só)
async function conferirCodigo(cod, fatores){
  let fs=fatores; if(!fs){ const { data, error } = await sb.auth.mfa.listFactors(); if(error) return error; fs=(data?.all||[]).filter(f=>f.factor_type==='totp' && f.status==='verified'); }
  let ult=new Error('Nenhum aplicativo cadastrado.');
  for(const f of fs){ const r=await sb.auth.mfa.challengeAndVerify({factorId:f.id, code:cod}); if(!r.error) return null; ult=r.error; }
  return ult;
}
$('#mfaForm').onsubmit = async e => {
  e.preventDefault(); const cod=$('#mfaCod').value.replace(/\D/g,''), er=$('#mfaErr'); er.textContent='';
  if(cod.length!==6){ er.textContent='Digite os 6 números do aplicativo.'; return; }
  const b=$('#mfaBtn'); b.disabled=true;
  try{ const err=await conferirCodigo(cod); if(err){ er.textContent=erroCodigo(err); $('#mfaCod').select(); } }
  finally{ b.disabled=false; }
};
$('#mfaCod').addEventListener('input', e => { e.target.value=e.target.value.replace(/\D/g,'').slice(0,6); if(e.target.value.length===6 && !$('#mfaBtn').disabled) $('#mfaForm').requestSubmit(); });
$('#mfaSair').onclick = async e => { e.preventDefault(); await sb.auth.signOut(); location.reload(); };
sb.auth.onAuthStateChange((_ev, session) => {
  if(_ev==='PASSWORD_RECOVERY' || (_ev==='SIGNED_IN' && VEIO_CONVITE && !recuperandoSenha)) pedeNovaSenha=true;
  if(session?.user && precisaCodigo(session)){
    // senha certa, falta o código: o sistema não abre
    if(S.user){ S.user=null; $('#app').classList.add('hidden'); }
    $('#login').classList.remove('hidden'); telaCodigo(true); return;
  }
  if(session?.user){ telaCodigo(false);
    if(pedeNovaSenha && !recuperandoSenha){ pedeNovaSenha=false; recuperandoSenha=true; setTimeout(()=>formSenha(true),600); }
    if(!S.user || S.user.id!==session.user.id){ S.user=session.user; iniciar(); } }
  else { S.user=null; limparLogin(); telaCodigo(false); $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); }
});
// menu "Duas etapas": ativar, ver ou desativar
async function formDuasEtapas(){
  abrirModal(`<h3>Verificação em duas etapas</h3><div id="d2" class="muted">Carregando…</div>`, {medio:true});
  const { data, error } = await sb.auth.mfa.listFactors();
  if(error){ $('#d2').textContent='Não foi possível consultar: '+error.message; return; }
  const todos=(data?.all||[]).filter(f=>f.factor_type==='totp'), ativos=todos.filter(f=>f.status==='verified');
  const box=$('#d2'); box.classList.remove('muted');
  if(ativos.length){
    box.innerHTML=`<p style="color:var(--ok);font-weight:600;margin-top:0">✓ Ativada</p>
      <p>Ao entrar, o sistema pede a senha <b>e</b> o código de 6 dígitos do aplicativo no celular. Sem o código, ninguém vê os dados, mesmo sabendo a senha.</p>
      <p class="muted" style="font-size:13px">Para desativar, digite o código que está aparecendo agora no aplicativo.</p>
      <label class="f"><span>Código</span><input id="d2Cod" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="max-width:160px;letter-spacing:4px"></label>
      <div class="err" id="d2Err"></div>
      <div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn danger" id="d2Off">Desativar</button></div>`;
    $('#d2Off').onclick=async()=>{
      const cod=$('#d2Cod').value.replace(/\D/g,''); $('#d2Err').textContent='';
      if(cod.length!==6){ $('#d2Err').textContent='Digite os 6 números do aplicativo.'; return; }
      const err=await conferirCodigo(cod, ativos); if(err){ $('#d2Err').textContent=erroCodigo(err); return; }
      for(const f of todos){ const r=await sb.auth.mfa.unenroll({factorId:f.id}); if(r.error){ $('#d2Err').textContent='Não foi possível desativar: '+r.error.message; return; } }
      await sb.auth.refreshSession().catch(()=>{});
      fecharModal(); toast('Verificação em duas etapas desativada.');
    };
    return;
  }
  box.innerHTML=`<p style="margin-top:0">Além da senha, o sistema passa a pedir um código de 6 dígitos que muda a cada 30 segundos, gerado por um aplicativo no seu celular. Assim, mesmo quem descobrir a sua senha não entra.</p>
    <p><b>1.</b> Instale no celular o <b>Google Authenticator</b> ou o <b>Microsoft Authenticator</b> (gratuitos, na loja de aplicativos).</p>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Agora não</button><button class="btn pri" id="d2Ini">Já instalei, continuar</button></div>`;
  $('#d2Ini').onclick=async()=>{
    // apaga tentativas de cadastro que ficaram pela metade
    for(const f of todos) await sb.auth.mfa.unenroll({factorId:f.id}).catch(()=>{});
    const r=await sb.auth.mfa.enroll({factorType:'totp', friendlyName:'Aplicativo '+new Date().toISOString().slice(0,16), issuer:AMB_TESTE?'Barbosa e Biondi (teste)':'Barbosa e Biondi'});
    if(r.error){ box.innerHTML=`<p class="err">Não foi possível começar: ${esc(r.error.message)}</p><div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button></div>`; return; }
    const fid=r.data.id, chave=String(r.data.totp.secret||'');
    // a imagem do código QR vem como SVG; é recodificada para abrir em qualquer navegador
    const qrBruto=String(r.data.totp.qr_code||''), qrSvg=qrBruto.slice(qrBruto.indexOf(',')+1);
    const qr=qrSvg.trim().startsWith('<') ? 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qrSvg) : qrBruto;
    setTimeout(()=>{ modalSujo=true;
    box.innerHTML=`<p style="margin-top:0"><b>2.</b> No aplicativo, toque em <b>+</b> e escolha <b>ler código QR</b>. Aponte a câmera para o quadrado abaixo.</p>
      <div style="text-align:center"><img src="${esc(qr)}" alt="Código QR" style="width:190px;height:190px;background:#fff;padding:6px;border:1px solid var(--line);border-radius:8px"></div>
      <p class="muted" style="font-size:12px;text-align:center">Não dá para ler? Escolha "inserir chave" no aplicativo e digite:<br><code style="font-size:13px;user-select:all">${esc(chave.replace(/(.{4})/g,'$1 ').trim())}</code></p>
      <p><b>3.</b> Digite o código de 6 dígitos que apareceu no aplicativo:</p>
      <label class="f"><span>Código</span><input id="d2Cod" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="max-width:160px;letter-spacing:4px"></label>
      <p class="muted" style="font-size:12px">Dica: leia o mesmo código QR também no tablet ou em outro celular. Se perder um aparelho, o outro continua funcionando.</p>
      <div class="err" id="d2Err"></div>
      <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="d2Ok">Ativar</button></div>`;
    $('#d2Cod').focus();
    $('#d2Ok').onclick=async()=>{
      const cod=$('#d2Cod').value.replace(/\D/g,''); $('#d2Err').textContent='';
      if(cod.length!==6){ $('#d2Err').textContent='Digite os 6 números do aplicativo.'; return; }
      const v=await sb.auth.mfa.challengeAndVerify({factorId:fid, code:cod});
      if(v.error){ $('#d2Err').textContent=erroCodigo(v.error); return; }
      modalSujo=false; fecharModal(); toast('Verificação em duas etapas ativada. Da próxima vez que entrar, o sistema vai pedir o código.');
    }; },0);
  };
}
$('#duasEtapas').onclick = () => formDuasEtapas();

async function iniciar(){
  // espera todos os arquivos do sistema carregarem (o login pode chegar antes dos arquivos de processos)
  if(document.readyState==='loading') await new Promise(r=>document.addEventListener('DOMContentLoaded', r, {once:true}));
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  limparLogin();
  // zera a contagem de senhas erradas deste e-mail (vale também para quem entrou pelo link de nova senha)
  sb.auth.getSession().then(({data})=>{ const t=data?.session?.access_token; if(t) fetch(LOGIN_FN,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+SUPABASE_ANON_JWT,apikey:SUPABASE_ANON_JWT,'x-user-token':t},body:JSON.stringify({acao:'ok'})}).catch(()=>{}); });
  $('#userEmail').textContent = S.user.email;
  const kPapel='fbb_papel_'+S.user.id;
  const cargasDono = () => { const o={ fin: tm('Financeiro (tudo)', carregar()), prefs: tm('Preferências', carregarPrefs()), cfg: window.carregarConfig ? tm('Configurações', carregarConfig()) : null };
    Object.values(o).forEach(p=>p&&p.catch(()=>{})); window._prefsP=o.prefs; return o; };
  const pre = lsGet(kPapel)==='dono' ? cargasDono() : null;
  // até as permissões chegarem, vale o papel da última vez (o menu não some se trocar de área nesse meio-tempo)
  if(pre) S.papel='dono';
  // permissões: se a consulta falhar (sessão vencida ao atualizar a página, rede instável), renova a sessão e tenta de novo,
  // em vez de concluir que o usuário não tem acesso
  let rd, rm;
  for(let t=0; t<4; t++){
    [rd, rm] = await tm('Permissões do usuário', Promise.all([sb.rpc('dono_id'), sb.rpc('vincular_membro')]));
    if(!rd.error && !rm.error) break;
    console.warn('permissões', rd.error?.message||rm.error?.message);
    try{ await sb.auth.refreshSession(); }catch(e){}
    await new Promise(r=>setTimeout(r, 700*(t+1)));
  }
  if(rd.error || rm.error){
    $('#nav').innerHTML=''; $('#title').textContent='Sem conexão';
    $('#view').innerHTML='<div class="card"><h3>Não consegui verificar suas permissões</h3><p>Verifique a internet e tente de novo.</p><button class="btn pri" onclick="location.reload()">Tentar de novo</button></div>';
    return;
  }
  S.donoId = rd.data; S.membro = rm.data;
  S.papel = S.user.id===S.donoId ? 'dono' : (S.membro && S.membro.ativo ? 'membro' : 'sem'); lsSet(kPapel, S.papel);
  if(S.papel==='sem'){
    document.querySelector('.area-switch').classList.add('hidden'); document.querySelector('.escopo-switch').classList.add('hidden');
    $('#nav').innerHTML=''; $('#title').textContent='Acesso pendente'; $('#tagEsc').textContent=''; $('#periodoBox').classList.add('hidden'); $('#btnNovo').classList.add('hidden');
    $('#view').innerHTML='<div class="card"><h3>Seu acesso ainda não foi liberado</h3><p>Peça ao administrador do escritório para cadastrar o seu e-mail ('+esc(S.user.email)+') em Usuários. Depois, saia e entre de novo.</p></div>';
    return;
  }
  if(S.papel==='membro'){
    S.area='proc';
    const pf=S.membro.permissoes||{};
    const [cl,pr,la]=await Promise.all([pf.clientes?.ver?carregarTodos('clientes','nome'):[], pf.processos?.ver?carregarTodos('processos','numero'):[], pf.financeiro?.ver?carregarTodos('lancamentos','data',false).then(L=>L.filter(l=>l.escopo==='escritorio')):[]]);
    S.clientes=cl; S.processos=pr; S.lanc=la;
    $('#userEmail').textContent = (S.membro.nome||'')+' · '+S.user.email;
  } else {
    // titular: financeiro, preferências, configuração e processos carregam em paralelo.
    // Abrindo no Financeiro, a tela aparece assim que o financeiro chega; os dados de processos
    // (agenda, publicações, andamentos, assinaturas) terminam de carregar em segundo plano.
    const c = pre || cargasDono();
    const procP = tm('Processos (tudo)', window.carregarProc ? carregarProc() : Promise.resolve());
    window._procCarregando=true; procP.catch(()=>{}).finally(()=>{ window._procCarregando=false; });
    await Promise.all([c.fin, c.prefs, c.cfg]); await semearCategorias();
    if(S.area==='proc'){ await procP; S.view=S.viewProc; }
    await tm('Desenhar a tela', Promise.resolve().then(render));
    mostrarTempos('tela aberta');
    procP.then(()=>{ if(S.area==='proc' || (S.view==='painel' && $('#modal').classList.contains('hidden'))) render(); })
      .catch(()=>{}).finally(()=>{ mostrarTempos('tudo carregado'); if(window.odAposIniciar) odAposIniciar(); });
    return;
  }
  if(S.papel!=='dono'){ await carregarPrefs(); if(window.carregarProc) await carregarProc(); }
  if(window.carregarConfig) await carregarConfig();
  if(S.area==='proc') S.view=S.viewProc;
  render();
  if(window.odAposIniciar) odAposIniciar();
}

// listas de filtro (Categorias, Situação...): fecham ao clicar fora delas ou apertar Esc
document.addEventListener('click', e => { document.querySelectorAll('details.ms[open]').forEach(d=>{ if(!d.contains(e.target)) d.open=false; }); });
document.addEventListener('keydown', e => { if(e.key==='Escape') document.querySelectorAll('details.ms[open]').forEach(d=>d.open=false); });
/* ================= DADOS ================= */
// campos com lista de sugestões: ao clicar num campo já preenchido, mostra todas as opções (o valor volta se nada for escolhido)
document.addEventListener('mousedown', e => { const i = e.target.closest && e.target.closest('input[list]'); if(!i || document.activeElement===i || !i.value) return;
  i.dataset.antes = i.value; i.dataset.ph = i.placeholder; i.placeholder = i.value; i.value = ''; });
document.addEventListener('focusout', e => { const i = e.target; if(!i.matches || !i.matches('input[list]') || i.dataset.antes===undefined) return;
  if(!i.value) i.value = i.dataset.antes; i.placeholder = i.dataset.ph || ''; delete i.dataset.antes; delete i.dataset.ph; });
async function q(p){ const r = await p; if(r.error){ toast(/clientes_documento_unico/.test(r.error.message) ? 'Já existe cliente cadastrado com este CPF/CNPJ.' : /processos_numero_unico/.test(r.error.message) ? 'Este processo já está cadastrado.' : /etiquetas_nome_unico|etiquetas_user_id_nome_key/.test(r.error.message) ? 'Já existe uma etiqueta com esse nome.' : /credito_usado/.test(r.error.message) ? 'Para usar só parte do adiantamento do cliente, rode antes a migração 56 no Supabase.' : /demanda_reprimida/.test(r.error.message) ? 'Para marcar Demanda reprimida, rode antes a migração 58 no Supabase.' : /prazo_manual/.test(r.error.message) ? 'Para digitar um vencimento diferente do calculado, rode antes a migração 57 no Supabase.' : 'Erro: '+r.error.message); throw r.error; } return r.data; }
async function carregar(){
  const [c,cat,cl,pr,so,me,fv,la] = await Promise.all([
    tm('Contas', q(sb.from('contas').select('*').order('nome'))),
    tm('Categorias', q(sb.from('categorias').select('*').order('nome'))),
    tm('Clientes', carregarTodos('clientes','nome')),
    tm('Processos (cadastro)', carregarTodos('processos','numero')),
    tm('Sócios', q(sb.from('socios').select('*').order('nome'))),
    tm('Metas', q(sb.from('metas').select('*').order('prazo'))),
    tm('Favorecidos', q(sb.from('favorecidos').select('*').order('nome'))),
    tm('Lançamentos', carregarLanc())
  ]);
  Object.assign(S,{contas:c,categorias:cat,clientes:cl,processos:pr,socios:so,metas:me,favorecidos:fv,lanc:la});
  // passivos (Pessoal): se a tabela ainda não existir (migração 46), o resto do sistema segue normal
  { const r=await sb.from('passivos').select('*').order('created_at'); S.passivos=r.error?[]:r.data; S.passivosErro=!!r.error; }
  await tm('Lançamentos fixos (meses seguintes)', estenderRecorrentes());
  try{ if(typeof reconciliarFaturas==='function') await reconciliarFaturas(); }catch(e){ console.warn('faturas',e); }
}
/* despesa/receita fixa mensal sem prazo: mantém lançamentos gerados até 12 meses à frente */
const REC_HORIZ=12;
const renovar = l => l.tipo==='despesa' && !l.recorrente && l.total_parcelas>1 && l.parcela===l.total_parcelas && /assinatura/i.test(byId(S.categorias,l.categoria_id)?.nome||'');
const pilPrev = l => l.previsto && !l.pago ? ` <a class="pill ${l.data<=hoje()?'late':''}" style="font-size:11px;padding:1px 7px;cursor:pointer;text-decoration:none" title="Cobrança fixa no cartão ainda não confirmada: não ocupa o limite. Clique para confirmar." onclick="event.stopPropagation();confirmarCobranca('${l.id}')">${l.data<=hoje()?'⚠ confirmar cobrança':'previsto · confirmar'}</a>` : '';
// receita declarada já recebida e sem nota fiscal emitida
const nfPendente = l => l.tipo==='receita' && l.escopo==='escritorio' && !foraRes(l) && !!l.declarado && !!l.pago && !l.nf_emitida;
const pilNf = l => nfPendente(l) ? ` <a class="pill" style="font-size:11px;padding:1px 7px;background:#fff4e0;color:#9a5b00;font-weight:700;cursor:pointer;text-decoration:none" title="Receita declarada recebida sem nota fiscal. Clique para emitir a NFS-e pelo sistema (ou edite o lançamento para informar uma nota já emitida)." onclick="event.stopPropagation();emitirNfse('${l.id}')">NF pendente · emitir</a>` : '';
const sufParc = l => pilNf(l) + pilPrev(l) + (renovar(l)?` <span class="pill" style="font-size:11px;padding:1px 7px;background:#fde2e2;color:#b42318;font-weight:700" title="Última parcela da assinatura">RENOVAR</span>`:'') + (l.recorrente ? ` <span class="pill" style="font-size:11px;padding:1px 7px" title="Fixo mensal sem prazo, até cancelar">↻ mensal</span>` : l.total_parcelas>1 ? ` <span class="muted">(${l.parcela}/${l.total_parcelas})</span>` : '');
async function estenderRecorrentes(){
  const grupos={}; S.lanc.filter(l=>l.recorrente&&l.grupo_id).forEach(l=>(grupos[l.grupo_id]=grupos[l.grupo_id]||[]).push(l));
  const lim=addMeses(hoje(),REC_HORIZ), rows=[];
  for(const g of Object.values(grupos)){
    g.sort((a,b)=>(a.parcela||0)-(b.parcela||0)); const pri=g[0], ult=g[g.length-1];
    const c=byId(S.contas,ult.conta_id), cart=c?.tipo==='cartao' && ult.tipo!=='transferencia';
    for(let k=(ult.parcela||1)+1;;k++){
      const off=k-(pri.parcela||1), d=addMeses(pri.data,off); if(d>lim) break;
      const r={data:d,parcela:k,total_parcelas:null,pago:false,data_pagamento:null,recorrente:true,previsto:cart&&d>hoje(),
        vencimento: cart ? vencFatura(c,mesFatura(c,d)) : addMeses(pri.vencimento||pri.data,off)};
      ['escopo','tipo','descricao','valor','conta_id','conta_destino_id','categoria_id','cliente_id','processo_id','natureza_honorario','reembolsavel','favorecido_id','obs','grupo_id'].forEach(x=>{ if(x in ult) r[x]=ult[x]; });
      rows.push(r);
    }
  }
  if(!rows.length) return;
  try{ const r=await sb.from('lancamentos').insert(rows).select();
    if(r.error){ if(r.error.code==='23505'){ S.lanc=await carregarLanc(); render(); } else console.warn('recorrentes',r.error.message); return; } // outro aparelho já criou os meses
    const ins=r.data; S.lanc=ins.concat(S.lanc); for(const d of ins) await sincReembolso(d); }catch(e){ console.warn('recorrentes',e); }
}
window.encerrarRecorrencia = id => {
  const l=byId(S.lanc,id); if(!l?.grupo_id) return;
  const g=S.lanc.filter(x=>x.grupo_id===l.grupo_id).sort((a,b)=>(a.parcela||0)-(b.parcela||0));
  const futuros=g.filter(x=>!x.pago && x.parcela>l.parcela);
  abrirModal(`<h3>Encerrar lançamento fixo</h3><p><b>${esc(l.descricao)}</b> deixa de se repetir. O último lançamento será o de <b>${fdata(l.data)}</b>.</p>
  <p class="muted">${futuros.length?`Serão excluídos ${futuros.length} lançamento(s) futuro(s) ainda em aberto. `:''}Os já pagos ficam como estão.</p>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn danger" id="rcOk">Encerrar</button></div>`);
  $('#rcOk').onclick=async()=>{
    const del=futuros.map(x=>x.id), dep=S.lanc.filter(x=>x.reembolso_de && del.includes(x.reembolso_de) && !x.pago).map(x=>x.id), todos=del.concat(dep);
    if(todos.length) await q(sb.from('lancamentos').delete().in('id',todos));
    S.lanc=S.lanc.filter(x=>!todos.includes(x.id));
    await q(sb.from('lancamentos').update({recorrente:false,total_parcelas:l.parcela}).eq('grupo_id',l.grupo_id));
    S.lanc.filter(x=>x.grupo_id===l.grupo_id).forEach(x=>{ x.recorrente=false; x.total_parcelas=l.parcela; });
    fecharModal(); toast('Lançamento fixo encerrado.'); render();
  };
};
/* confirma uma cobrança fixa prevista no cartão: passa a contar no limite */
window.confirmarCobranca = id => {
  const l=byId(S.lanc,id); if(!l) return; const c=byId(S.contas,l.conta_id);
  abrirModal(`<h3>Confirmar cobrança no cartão</h3><p><b>${esc(l.descricao)}</b> · ${esc(c?.nome||'')}</p>
  <div class="fgrid"><label class="f"><span>Valor cobrado</span><input id="ccV" type="number" step="0.01" value="${Number(l.valor).toFixed(2)}"></label>
  <label class="f"><span>Data do débito no cartão (competência)</span><input id="ccD" type="date" value="${l.data<=hoje()?l.data:hoje()}"></label></div>
  <div class="muted" id="ccFat" style="font-size:12.5px;margin:-4px 0 10px"></div>
  <label class="chk hidden" id="ccW"><input type="checkbox" id="ccAll" checked> Usar o novo valor também nos próximos meses</label>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ccOk">Confirmar</button></div>`);
  $('#ccV').oninput=()=>$('#ccW').classList.toggle('hidden', !l.grupo_id || Math.abs(Number($('#ccV').value)-Number(l.valor))<0.005);
  // mostra em qual fatura a cobrança entra, conforme a data do débito
  const pintaFat=()=>{ const d=$('#ccD').value; $('#ccFat').textContent = d && c?.tipo==='cartao' ? `Entra na fatura que vence em ${fdata(vencFatura(c,mesFatura(c,d)))}.` : ''; };
  $('#ccD').oninput=pintaFat; $('#ccD').onchange=pintaFat; pintaFat();
  $('#ccOk').onclick=async()=>{
    const v=Number($('#ccV').value), d=$('#ccD').value; if(!(v>0)||!d){ toast('Informe valor e data.'); return; }
    const upd={previsto:false,valor:v,data:d}; if(c?.tipo==='cartao') upd.vencimento=vencFatura(c,mesFatura(c,d));
    const antes={previsto:true,valor:l.valor,data:l.data,vencimento:l.vencimento}; let segAntes=[];
    await q(sb.from('lancamentos').update(upd).eq('id',l.id)); Object.assign(l,upd);
    if(l.grupo_id && $('#ccAll').checked && !$('#ccW').classList.contains('hidden')){
      const seg=S.lanc.filter(x=>x.grupo_id===l.grupo_id && x.parcela>l.parcela && !x.pago);
      segAntes=seg.map(x=>[x,x.valor]);
      if(seg.length){ await q(sb.from('lancamentos').update({valor:v}).in('id',seg.map(x=>x.id))); seg.forEach(x=>x.valor=v); }
    }
    await sincReembolso(l); fecharModal(); render();
    toastDesfazer('Cobrança confirmada.', async()=>{
      await q(sb.from('lancamentos').update(antes).eq('id',l.id)); Object.assign(l,antes);
      for(const [x,val] of segAntes){ await q(sb.from('lancamentos').update({valor:val}).eq('id',x.id)); x.valor=val; }
      await sincReembolso(l); toast('Confirmação desfeita: voltou a ser previsto.'); render(); });
  };
};
window.confirmarCobrancasVencidas = ids => confirmar(`Confirmar ${ids.length} cobrança(s) pelos valores previstos?`, async()=>{
  await q(sb.from('lancamentos').update({previsto:false}).in('id',ids)); S.lanc.filter(x=>ids.includes(x.id)).forEach(x=>x.previsto=false); fecharModal(); render();
  toastDesfazer(ids.length+' cobrança(s) confirmada(s).', async()=>{ await q(sb.from('lancamentos').update({previsto:true}).in('id',ids)); S.lanc.filter(x=>ids.includes(x.id)).forEach(x=>x.previsto=true); toast('Confirmação desfeita.'); render(); });
}, 'Confirmar', 'pri');
function avisoPrevistos(){
  const P=S.lanc.filter(l=>l.previsto && !l.pago && l.data<=hoje() && l.escopo===S.escopo).sort((a,b)=>a.data.localeCompare(b.data)); if(!P.length) return '';
  return `<div class="card no-print" style="border-color:#f3c98b;background:#fff8ec;margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>⚠ ${P.length} cobrança(s) fixa(s) no cartão aguardando confirmação</b><span class="grow"></span><button class="btn sm pri" onclick="confirmarCobrancasVencidas(${esc(JSON.stringify(P.map(x=>x.id)))})">Confirmar todas pelo valor previsto</button></div>
  ${P.map(l=>`<div class="list-item"><span class="grow">${esc(l.descricao)} <span class="muted">· ${esc(byId(S.contas,l.conta_id)?.nome||'')} · ${fdata(l.data)}</span></span><b>${brl(l.valor)}</b><button class="btn sm" onclick="confirmarCobranca('${l.id}')">Confirmar / ajustar</button></div>`).join('')}</div>`;
}
// O banco devolve no máximo 1000 linhas por consulta: tabelas que passam disso são lidas em lotes.
// A ordem inclui o id para que nenhuma linha se repita nem fique de fora entre um lote e outro.
async function carregarTodos(tabela, coluna, asc=true){
  let out=[], from=0;
  while(true){
    const d = await q(sb.from(tabela).select('*').order(coluna,{ascending:asc}).order('id').range(from, from+999));
    out = out.concat(d); if(d.length<1000) break; from+=1000;
  }
  return out;
}
async function carregarLanc(){
  let out=[], from=0;
  while(true){
    const d = await q(sb.from('lancamentos').select('*').order('data',{ascending:false}).order('id').range(from, from+999));
    out = out.concat(d); if(d.length<1000) break; from+=1000;
  }
  return out;
}
async function semearCategorias(){
  const novos=[];
  for(const e of ['pessoal','escritorio']){
    if(S.categorias.some(c=>c.escopo===e)) continue;
    for(const tipo of ['receita','despesa']) CAT_PADRAO[e][tipo].forEach(nome=>novos.push({escopo:e,tipo,nome}));
  }
  // categorias do adiantamento de custas por cliente (criadas uma vez, se faltarem)
  if(S.categorias.some(c=>c.escopo==='escritorio')){
    const tem=(tipo,re)=>S.categorias.some(c=>c.escopo==='escritorio'&&c.tipo===tipo&&re.test(normNome(c.nome).replace(/[^a-z]/g,'')));
    if(!tem('receita',/adiantamento.*cust|cust.*adiantamento/)) novos.push({escopo:'escritorio',tipo:'receita',nome:'Adiantamento de custas (cliente)'});
    if(!tem('despesa',/devolu.*adiantamento/)) novos.push({escopo:'escritorio',tipo:'despesa',nome:'Devolução de adiantamento de custas'});
  }
  if(novos.length){ try{ const d=await q(sb.from('categorias').insert(novos).select()); S.categorias=S.categorias.concat(d); }catch(e){ console.warn('categorias',e); } }
}

/* filtros por escopo */
const contasE = () => S.contas.filter(c=>c.escopo===S.escopo);
const catsE = (tipo) => S.categorias.filter(c=>c.escopo===S.escopo && (!tipo||c.tipo===tipo)).sort((a,b)=>a.nome.localeCompare(b.nome));
const escConta = id => byId(S.contas,id)?.escopo;
// categoria marcada "não conta como receita/despesa" (ex.: dinheiro que entra pela maquininha passando o próprio cartão):
// mexe no saldo das contas e na fatura do cartão, mas fica fora do painel, dos relatórios e das notas fiscais
const foraRes = l => l.tipo!=='transferencia' && !!l.categoria_id && !!byId(S.categorias,l.categoria_id)?.fora_resultado;
const entreAreas = l => l.tipo==='transferencia' && l.conta_destino_id && escConta(l.conta_destino_id) && escConta(l.conta_destino_id)!==l.escopo;
const lancE = () => S.lanc.filter(l=>l.escopo===S.escopo || (entreAreas(l) && escConta(l.conta_destino_id)===S.escopo));
const nomeContaA = id => { const c=byId(S.contas,id); return c ? c.nome+(c.escopo!==S.escopo?` (${c.escopo==='pessoal'?'Pessoal':'Escritório'})`:'') : ''; };
const byId = (arr,id) => arr.find(x=>x.id===id);
const nomeCat = id => byId(S.categorias,id)?.nome || 'Sem categoria';
const nomeConta = id => byId(S.contas,id)?.nome || '';
/* nome do cliente para exibir: sempre acompanhado do representante legal (menor, incapaz, PJ) */
const nomeCliPuro = id => byId(S.clientes,id)?.nome || '';
const repDeCli = c => c?.representante_id ? byId(S.clientes,c.representante_id) : null;
const nomeCliExib = c => c ? c.nome + (repDeCli(c) ? ` (rep. ${repDeCli(c).nome})` : '') : '';
const nomeCli = id => nomeCliExib(byId(S.clientes,id));
const nomeFav = id => byId(S.favorecidos,id)?.nome || '';
const favsE = () => S.favorecidos.filter(f=>f.escopo===S.escopo).sort((a,b)=>a.nome.localeCompare(b.nome));
const dataValida = d => !!d && d >= '2000-01-01' && d <= '2100-12-31';

// Estorno/crédito no cartão (receita lançada no cartão): abate a fatura, nunca fica "a receber".
const estornoCartao = l => l.tipo==='receita' && byId(S.contas,l.conta_id)?.tipo==='cartao';
// situação da fatura do item: o estorno já entra quitado, então segue a fatura em que está
const fatPaga = l => { if(!estornoCartao(l)) return !!l.pago; const c=byId(S.contas,l.conta_id); return faturaQuitada(c, faturaDe(c,l)); };
function saldoConta(c){
  // no cartão, o saldo inicial é o limite já usado (vale digitado positivo ou negativo)
  let s = c.tipo==='cartao' ? -Math.abs(Number(c.saldo_inicial)||0) : (Number(c.saldo_inicial)||0);
  for(const l of S.lanc){
    // cobrança fixa ainda prevista (não confirmada) não ocupa limite
    if(l.previsto && !l.pago) continue;
    // compra no cartão entra no limite usado na hora, mesmo antes de a fatura ser paga
    if(!l.pago && !(l.tipo!=='transferencia' && l.conta_id===c.id && c.tipo==='cartao')) continue;
    const v = Number(l.valor);
    if(l.tipo==='transferencia'){ if(l.conta_id===c.id) s-=v; if(l.conta_destino_id===c.id) s+=v; }
    else if(l.conta_id===c.id){ s += l.tipo==='receita'? v : -v; }
  }
  return s;
}
const ehCompraCartao = l => l.tipo!=='transferencia' && byId(S.contas,l.conta_id)?.tipo==='cartao';
// despesa do escritório paga com cartão pessoal: entra na fatura do cartão (Pessoal), o escritório não paga
const noCartaoPessoal = l => l.escopo==='escritorio' && l.tipo!=='transferencia' && escConta(l.conta_id)==='pessoal';
const limiteUsado = c => -saldoConta(c);
const limiteDisp = c => c.limite ? Number(c.limite) - limiteUsado(c) : null;
const linhaCartao = c => `<span class="muted" style="font-size:12.5px">usado ${brl(limiteUsado(c))}</span> · <b class="${limiteDisp(c)!=null&&limiteDisp(c)<0?'neg':''}">${limiteDisp(c)!=null?brl(limiteDisp(c))+' disponível':'sem limite cadastrado'}</b>`;
function statusL(l){
  if(estornoCartao(l)) return {cls:'ok', t:'Abatido na fatura'};
  if(l.pago) return {cls:'ok', t: l.tipo==='receita'?'Recebido':'Pago'};
  if(l.previsto && ehCompraCartao(l)) return l.data<=hoje() ? {cls:'late', t:'Confirmar cobrança'} : {cls:'wait', t:'Previsto'};
  if(noCartaoPessoal(l) && S.escopo==='escritorio') return {cls:'wait', t:'Cartão pessoal · na fatura'};
  if(ehCompraCartao(l)) return (l.vencimento||l.data)<hoje() ? {cls:'late', t:'Fatura vencida'} : {cls:'wait', t:'Na fatura'};
  const v = l.vencimento || l.data;
  if(v < hoje()) return {cls:'late', t:'Vencido'};
  return {cls:'wait', t: l.tipo==='receita'?'A receber':'A pagar'};
}
/* fatura do cartão: mês (YYYY-MM) a que pertence uma compra */
/* fatura do cartão: identificada pelo mês do VENCIMENTO (como os bancos chamam: "fatura de janeiro" vence em janeiro).
   Compra feita no dia do fechamento ou depois entra na fatura seguinte. */
function mesFechamento(cartao, dataIso){
  const dia = Number(dataIso.slice(8,10));
  const fech = cartao.dia_fechamento || 31;
  return dia >= fech && cartao.dia_fechamento ? ym(addMeses(dataIso.slice(0,8)+'01',1)) : ym(dataIso);
}
function mesFatura(cartao, dataIso){
  const mf = mesFechamento(cartao, dataIso);
  const dv = cartao.dia_vencimento || 10;
  // se o vencimento cai antes (ou no dia) do fechamento, a fatura vence no mês seguinte ao fechamento
  return (cartao.dia_fechamento && dv <= cartao.dia_fechamento) ? ym(addMeses(mf+'-01',1)) : mf;
}
function vencFatura(cartao, mesF){
  const dv = cartao.dia_vencimento || 10;
  const [y,m] = mesF.split('-').map(Number); const ult = new Date(y,m,0).getDate();
  return mesF+'-'+String(Math.min(dv,ult)).padStart(2,'0');
}
/* Compra parcelada no cartão: todas as parcelas guardam a data da compra (competência);
   a parcela 1 cai na fatura da compra, a 2 na fatura seguinte, e assim por diante.
   Assinaturas (categoria "Assinatura") e cobranças fixas mensais continuam com uma data por mês. */
const ymMais = (m,n) => ym(addMeses(m+'-01',n));
const vencParcela = (cartao, dataCompra, k) => vencFatura(cartao, ymMais(mesFatura(cartao,dataCompra), (k||1)-1));
const ehAssinatura = catId => /assinatura/i.test(byId(S.categorias,catId)?.nome||'');
// fatura do lançamento: das parcelas 2 em diante vale o vencimento gravado (a data é a da compra)
function faturaDe(cartao, l){ return (l.parcela>1 && !l.recorrente && l.vencimento) ? ym(l.vencimento) : mesFatura(cartao, l.data); }
// série de parcelas no cartão com a mesma data em todas (compra parcelada)
const grupoDataFixa = g => g.length>1 && !g[0].recorrente && g.every(x=>x.data===g[0].data);

/* ================= RENDER ================= */
const porNome=(a,b)=>(a.nome||'').localeCompare(b.nome||'','pt-BR',{sensitivity:'base'});
function render(){
  // contas e categorias sempre em ordem alfabética
  S.contas.sort(porNome); S.categorias.sort(porNome);
  if(S.papel==='membro') S.area='proc';
  const proc = S.area==='proc' && window.NAV_PROC;
  document.querySelector('.area-switch').classList.toggle('hidden', S.papel==='membro');
  { const keep=['menu-on','side-off','discreto'].filter(c=>document.body.classList.contains(c)); document.body.className = 'esc-'+S.escopo + (proc?' area-proc':'') + (keep.length?' '+keep.join(' '):''); }
  document.querySelectorAll('.area-switch button').forEach(b=>b.classList.toggle('on', b.dataset.area===(proc?'proc':'fin')));
  document.querySelector('.escopo-switch').classList.toggle('hidden', !!proc);
  document.querySelectorAll('.escopo-switch button').forEach(b=>b.classList.toggle('on', b.dataset.esc===S.escopo));
  const navList = proc ? NAV_PROC.filter(n=>!n.perm || pode(...n.perm)) : NAV;
  if(!VIEWS[S.view] || (proc && !S.view.startsWith('p_')) || (!proc && S.view.startsWith('p_'))) S.view = proc ? 'p_painel' : 'painel';
  if(discreto() && navList.find(n=>n.id===S.view)?.disc) S.view='painel';
  const item = navList.find(n=>n.id===S.view);
  if(item?.only && item.only!==S.escopo) S.view='painel';
  if(proc) S.viewProc=S.view; else S.viewFin=S.view;
  const ativo = proc && window.PROC_PAI ? (PROC_PAI[S.view]||S.view) : S.view;
  $('#nav').innerHTML = navList.filter(n=>(!n.only||n.only===S.escopo) && !(n.disc && discreto())).map(n=> n.sep ? `<div class="sep">${n.sep}</div>` : `<a data-v="${n.id}" class="${n.id===ativo?'on':''}" title="${n.t}">${ico(n.id)}<span class="lbl">${n.t}</span>${window.navBadge&&navBadge(n.id)?`<span class="nb">${navBadge(n.id)}</span>`:''}</a>`).join('');
  $('#title').textContent = (navList.find(n=>n.id===S.view)||{}).t || (window.tituloProc?tituloProc():'');
  $('#tagEsc').textContent = proc ? 'Processos' : (S.escopo==='pessoal'?'Pessoal':'Escritório');
  const [y,m] = S.mes.split('-').map(Number);
  $('#pLabel').textContent = MESES[m-1]+' '+y;
  { const h=$('#pHoje'); if(h){ const at=S.mes===ym(hoje()); h.style.opacity=at?'.35':''; h.title=at?'Já está no mês atual':'Voltar para o mês atual'; } }
  $('#periodoBox').classList.toggle('hidden', !!proc || ['cadastros','clientes','metas','pendentes','favorecidos'].includes(S.view) || (['honorarios','custas'].includes(S.view) && typeof FILTROS!=='undefined' && !['mes','mesant','tri','sem','ano','12m'].includes(FILTROS[S.view==='custas'?'custas':'hon'].preset)) || (S.view==='relatorios' && !['mes','mesant','tri','sem','ano','12m'].includes(RF.preset)) || (S.view==='lancamentos' && !['mes','mesant','tri','sem','ano','12m'].includes(LF.preset)) || (S.view==='notas' && typeof NF!=='undefined' && !['mes','mesant','tri','sem','ano','12m'].includes(NF.preset)));
  if(proc && window.botaoNovoProc) botaoNovoProc(); else { $('#btnNovo').classList.remove('hidden'); $('#btnNovo').textContent='+ Lançamento'; $('#btnNovo').onclick=()=>formLanc(); }
  destruirGraficos();
  VIEWS[S.view]();
}
document.querySelector('.area-switch').onclick = e => { const b=e.target.closest('button'); if(!b) return; S.area=b.dataset.area; lsSet('fbb_area',S.area); S.view = S.area==='proc' ? S.viewProc : S.viewFin; render(); window.scrollTo(0,0);
  // processos ainda carregando (logo depois de entrar): avisa em vez de mostrar a tela vazia; quando chegar, a tela se redesenha
  if(S.area==='proc' && window._procCarregando) $('#view').innerHTML='<div class="card empty">Carregando processos...</div>'; };
document.querySelector('.escopo-switch').onclick = e => { const b=e.target.closest('button'); if(!b) return; S.escopo=b.dataset.esc; lsSet('fbb_escopo',S.escopo); LF.cats=[];LF.contas=[];LF.favs=[];RF.cats=[];RF.contas=[];RF.favs=[]; render(); };
$('#nav').onclick = e => { const a=e.target.closest('a[data-v]'); if(!a) return; S.view=a.dataset.v; render(); window.scrollTo(0,0); };
$('#pPrev').onclick = () => { S.mes = ym(addMeses(S.mes+'-01',-1)); render(); };
$('#pNext').onclick = () => { S.mes = ym(addMeses(S.mes+'-01',1)); render(); };
$('#pHoje').onclick = () => { S.mes = ym(hoje()); render(); };

let graficos=[];
function destruirGraficos(){ graficos.forEach(g=>g.destroy()); graficos=[]; }
const CORES = ['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647'];
const OUTROS = '#9aa1ab';

const VIEWS = {};

/* ---------- PAINEL ---------- */

/* ---------- TEXTO COM FORMATAÇÃO (negrito, tamanho, cor...) ----------
   Caixas <textarea data-rico> viram um editor com barra de formatação. O texto formatado é guardado como
   HTML limpo; texto sem formatação continua guardado como texto simples, como sempre foi.
   htmlRico(v): HTML seguro para exibir. textoPuro(v): só o texto, para busca, planilhas e agendas externas. */
const RICO_TAGS = new Set(['B','STRONG','I','EM','U','S','STRIKE','BR','DIV','P','UL','OL','LI','SPAN','FONT']);
const RICO_ESTILOS = ['font-size','color','background-color','font-weight','font-style','text-decoration','text-decoration-line'];
const ehRico = v => /<(b|strong|i|em|u|s|strike|br|div|p|ul|ol|li|span|font)\b[^>]*>/i.test(String(v ?? ''));
function limparRico(html){
  const tpl = document.createElement('template'); tpl.innerHTML = String(html ?? '');
  const limpa = no => {
    [...no.childNodes].forEach(n => {
      if(n.nodeType === 3) return;
      if(n.nodeType !== 1 || ['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','TEMPLATE'].includes(n.tagName)){ n.remove(); return; }
      limpa(n);
      if(!RICO_TAGS.has(n.tagName)){ n.replaceWith(...n.childNodes); return; }
      const est = n.getAttribute('style') || '', cor = n.getAttribute('color'), tam = n.getAttribute('size');
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      const ok = est.split(';').map(s => s.trim()).filter(s => { const [k, ...r] = s.split(':'); const v = r.join(':').trim().toLowerCase();
        return RICO_ESTILOS.includes((k||'').trim().toLowerCase()) && /^[#a-z0-9(),.%\s-]+$/.test(v) && !/url|expression/.test(v); });
      if(ok.length) n.setAttribute('style', ok.join(';'));
      if(n.tagName === 'FONT'){ if(cor && /^(#[0-9a-f]{3,6}|[a-z]+|rgb\([\d,\s]+\))$/i.test(cor)) n.setAttribute('color', cor); if(/^[1-7]$/.test(tam||'')) n.setAttribute('size', tam); }
    });
  };
  limpa(tpl.content);
  return tpl.innerHTML;
}
function textoPuro(v){
  const s = String(v ?? ''); if(!ehRico(s)) return s;
  const d = document.createElement('div'); d.innerHTML = limparRico(s);
  d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
  d.querySelectorAll('li').forEach(li => li.prepend('• '));
  d.querySelectorAll('div,p,li').forEach(b => b.append('\n'));
  return d.textContent.replace(/\n{3,}/g, '\n\n').trim();
}
const htmlRico = v => ehRico(v) ? limparRico(v) : esc(v).replace(/\n/g, '<br>');
// valor a guardar: sem formatação de verdade, volta a ser texto simples (planilhas e agendas externas ficam limpas)
function valorRico(ed){
  const h = limparRico(ed.innerHTML);
  return /<(b|strong|i|em|u|s|strike|ul|ol|font|span)\b/i.test(h) ? h.trim() : textoPuro(h);
}
function ativarRico(ta){
  if(ta.dataset.ricoOk) return; ta.dataset.ricoOk = '1';
  let caixa = ta.closest('label');
  if(caixa){ const d = document.createElement('div'); d.className = caixa.className + ' rico-campo'; d.append(...caixa.childNodes); caixa.replaceWith(d); caixa = d; }
  const bt = (cmd, rot, tit, arg) => `<button type="button" data-cmd="${cmd}"${arg?` data-arg="${arg}"`:''} title="${tit}">${rot}</button>`;
  const barra = document.createElement('div'); barra.className = 'rico-barra';
  barra.innerHTML = bt('bold','<b>N</b>','Negrito (Ctrl+B)') + bt('italic','<i>I</i>','Itálico (Ctrl+I)') + bt('underline','<u>S</u>','Sublinhado (Ctrl+U)') + bt('strikeThrough','<s>T</s>','Tachado')
    + `<select data-cmd="fontSize" title="Tamanho da letra"><option value="">Tamanho</option><option value="2">Pequeno</option><option value="3">Normal</option><option value="5">Grande</option><option value="6">Muito grande</option></select>`
    + bt('foreColor','<span style="color:#c62828">A</span>','Letra vermelha','#c62828') + bt('foreColor','<span style="color:#1565c0">A</span>','Letra azul','#1565c0') + bt('foreColor','<span style="color:#2e7d32">A</span>','Letra verde','#2e7d32') + bt('foreColor','A','Letra preta','#191919')
    + bt('hiliteColor','<span style="background:#fff176;padding:0 3px">ab</span>','Marca-texto amarelo','#fff176')
    + bt('insertUnorderedList','•','Lista com marcadores') + bt('insertOrderedList','1.','Lista numerada') + bt('removeFormat','⌫','Tirar formatação');
  const ed = document.createElement('div'); ed.className = 'rico-editor'; ed.contentEditable = 'true';
  ed.style.minHeight = (Number(ta.getAttribute('rows')) || 3) * 1.6 + 1 + 'em';
  ed.innerHTML = htmlRico(ta.value);
  if(ta.placeholder) ed.dataset.ph = ta.placeholder;
  ta.style.display = 'none'; ta.after(barra, ed);
  const sync = () => { ta.value = valorRico(ed); ed.classList.toggle('vazio', !ed.textContent.trim() && !ed.querySelector('li')); };
  const exec = (cmd, arg) => { ed.focus(); document.execCommand('styleWithCSS', false, cmd === 'hiliteColor'); document.execCommand(cmd, false, arg ?? null); sync(); ta.dispatchEvent(new Event('input', {bubbles:true})); };
  barra.addEventListener('mousedown', e => { if(e.target.closest('button')) e.preventDefault(); }); // mantém o texto selecionado
  barra.addEventListener('click', e => { const b = e.target.closest('button'); if(b) exec(b.dataset.cmd, b.dataset.arg); });
  barra.querySelector('select').addEventListener('change', e => { const v = e.target.value; e.target.value = ''; if(v) exec('fontSize', v); });
  ed.addEventListener('input', sync);
  ed.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
  sync();
}
new MutationObserver(() => document.querySelectorAll('#modalBox textarea[data-rico]:not([data-rico-ok])').forEach(ativarRico))
  .observe(document.getElementById('modalBox'), {childList:true, subtree:true});

/* ===== Sincronia entre abas =====
   Ao salvar/excluir numa aba, as outras abas abertas (mesmo navegador) recarregam os dados e redesenham.
   Ao voltar para uma aba parada há mais de 1 minuto, ela também recarrega (pega mudanças do celular ou de outra pessoa).
   Nunca recarrega com um formulário aberto nem redesenha no meio de uma digitação: espera e tenta de novo. */
const SYNC_ID = Math.random().toString(36).slice(2);
const syncCanal = window.BroadcastChannel ? new BroadcastChannel('fbb-sync') : null;
let syncSilencio = 0, syncUltima = Date.now(), syncAvisoT = null, syncPend = false, syncRodando = false;
function syncAvisar(){ if(syncSilencio || !syncCanal) return; clearTimeout(syncAvisoT); syncAvisoT = setTimeout(()=>{ try{ syncCanal.postMessage({de:SYNC_ID}); }catch(e){} }, 400); }
// toda gravação bem-sucedida (insert/update/delete/upsert/rpc) avisa as outras abas
{ const fromOrig = sb.from.bind(sb);
  sb.from = tab => { const b = fromOrig(tab);
    ['insert','update','delete','upsert'].forEach(m=>{ const f=b[m]; if(typeof f!=='function') return;
      b[m] = (...a) => { const r=f.apply(b,a), t0=r.then.bind(r); r.then=(ok,err)=>t0(res=>{ if(res && !res.error) syncAvisar(); return res; }).then(ok,err); return r; }; });
    return b; };
  const rpcOrig = sb.rpc.bind(sb), soLeitura = ['dono_id','vincular_membro'];
  sb.rpc = (nome, ...a) => { const r=rpcOrig(nome, ...a); if(soLeitura.includes(nome)) return r; const t0=r.then.bind(r); r.then=(ok,err)=>t0(res=>{ if(res && !res.error) syncAvisar(); return res; }).then(ok,err); return r; }; }
const syncOcupado = () => !$('#modal').classList.contains('hidden') || !!document.querySelector('details.ms[open]');
const syncDigitando = () => { const a=document.activeElement; return !!(a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
async function syncRecarregar(){
  if(!S.user || !S.papel || S.papel==='sem' || $('#app').classList.contains('hidden')) return;
  if(syncRodando){ syncPend=true; return; }
  if(syncOcupado()){ syncPend=true; setTimeout(syncRecarregar, 1500); return; } // formulário aberto: não troca os dados por baixo dele
  syncRodando=true; syncPend=false; syncSilencio++;
  try{
    const ps=[]; if(S.papel==='dono') ps.push(carregar(), carregarPrefs()); if(window.carregarProc) ps.push(carregarProc());
    await Promise.all(ps); syncUltima=Date.now();
  }catch(e){ /* sem conexão: tenta na próxima */ }
  finally{ syncSilencio--; syncRodando=false; }
  syncRedesenhar();
  if(syncPend) setTimeout(syncRecarregar, 300);
}
function syncRedesenhar(){
  if(syncOcupado() || syncDigitando()){ setTimeout(syncRedesenhar, 1500); return; }
  const y=window.scrollY; render(); window.scrollTo(0,y);
}
if(syncCanal) syncCanal.onmessage = e => { if(e.data?.de!==SYNC_ID) syncRecarregar(); };
document.addEventListener('visibilitychange', () => { if(document.visibilityState==='visible' && Date.now()-syncUltima > 60000) syncRecarregar(); });

/* modo discreto: botão de olho no topo */
{ const b=$('#btnDisc'); if(b){ const pinta=()=>{ const on=discreto(); b.textContent=on?'🙈':'👁'; b.title=on?'Modo discreto ligado: clique para mostrar os valores':'Modo discreto: esconder valores (para quando alguém estiver vendo a tela)'; b.classList.toggle('pri',on); };
  if(lsGet('fbb_discreto','0')==='1') document.body.classList.add('discreto'); pinta();
  b.onclick=()=>{ document.body.classList.toggle('discreto'); lsSet('fbb_discreto',discreto()?'1':'0'); pinta(); if(S.user && S.papel && S.papel!=='sem') render(); }; } }
