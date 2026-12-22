/* =====================================================================
   PUBLICAÇÕES (DJEN / Comunica PJe) → prazos na agenda
   ===================================================================== */
const PUBF0 = () => ({busca:'', tribunal:'', per:'', de:'', ate:'', venc:'', vde:'', vate:'', vinc:'', pres:false, cli:'', tipo:'', orgao:'', agenda:'', ord:'disp'});
const PUBF = Object.assign({status:'nova'}, PUBF0());
const oabsMonitoradas = () => lerPref('oabs_djen') || [{num:'161542', uf:'MG'}];
const nomesMonitorados = () => lerPref('nomes_djen') || ['MARCOS VINICIUS BARBOSA LIMA'];
const oabsOutros = () => lerPref('oabs_djen_outros') || [], nomesOutros = () => lerPref('nomes_djen_outros') || [];
const criminalPub = x => { const p=byId(S.processos,x.processo_id); return ehCriminal([p?.acao,p?.vara,x.classe,x.orgao].join(' ')); };
// Vencimento digitado à mão (prazo_manual): vale a data guardada, e o evento fica na data em que está na agenda.
const prazoPub = x => {
  if(x.prazo_manual && x.data_fim){ const ev=byId(S.eventos,x.evento_id); return {publicacao:null, inicio:null, fim:x.data_fim, evento:ev?.data||antUtil(x.data_fim), manual:true}; }
  return x.prazo_dias ? calcPrazo(x.data_disp, x.prazo_dias, !!x.prazo_corridos, !!x.prazo_urgente) : null; };
const rotContagem = x => x.prazo_corridos ? 'dias corridos' : 'dias úteis';
const digNum = v => (v||'').split('|')[0].replace(/\D/g,'');
const procPorNumero = num => { const d=(num||'').replace(/\D/g,''); return d ? (S.processos.find(p=>digNum(p.numero)===d) || S.processos.find(p=>(p.numeros_vinculados||[]).some(v=>digNum(v)===d))) : null; };
const isoBr = iso => iso ? iso.split('-').reverse().join('/') : '';
// Anotação escrita ao tratar a publicação: vai no início da descrição do evento e do andamento,
// antes dos dados automáticos da publicação (separados por MARCA_PUB, para reabrir e editar depois).
const MARCA_PUB = '—— Dados da publicação ——';
// texto da publicação: alguns tribunais mandam página HTML; mostra só o texto
window.txtPub = x => x._txt ?? (x._txt = ((t) => { t = String(t || ""); if (!/<(html|body|article|div|p|br|span|table|header)\b/i.test(t)) return t;
  return t.replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d|article|header|section|table)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&([a-zA-Z]+);/g, (m, n) => ({ aacute:"á", eacute:"é", iacute:"í", oacute:"ó", uacute:"ú", Aacute:"Á", Eacute:"É", Iacute:"Í", Oacute:"Ó", Uacute:"Ú", atilde:"ã", otilde:"õ", Atilde:"Ã", Otilde:"Õ", acirc:"â", ecirc:"ê", ocirc:"ô", Acirc:"Â", Ecirc:"Ê", Ocirc:"Ô", agrave:"à", Agrave:"À", ccedil:"ç", Ccedil:"Ç", uuml:"ü", ordm:"º", ordf:"ª", sect:"§", deg:"°", ndash:"–", mdash:"—", ldquo:"“", rdquo:"”", lsquo:"‘", rsquo:"’", hellip:"…", nbsp:" ", amp:"&", lt:"<", gt:">", quot:'"', apos:"'" })[n] ?? m).replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(+n))
    .split("\n").map((l) => l.replace(/[ \t\r\f\v]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim(); })(x.texto));
const juntarNotaPub = (nota, auto) => { nota=(nota||'').trim(); if(!nota) return auto;
  return ehRico(nota) ? nota+'<br><br><b>'+MARCA_PUB+'</b><br>'+esc(auto).replace(/\n/g,'<br>') : nota+'\n\n'+MARCA_PUB+'\n'+auto; };
const notaDaDescPub = d => { d=String(d||''); const i=d.indexOf(MARCA_PUB); if(i<0) return '';
  return d.slice(0,i).replace(/(<br\s*\/?>|<b>|\s)+$/gi,'').trim(); };
// Sistema(s) do tribunal da publicação: primeiro pelo link do documento (mostra onde o processo corre de fato),
// depois pelo cadastro do processo; sem nenhum dos dois, oferece o PJe.
// só o endereço do próprio tribunal conta (um link do portal de comunicações, comum a todos, não diz o sistema)
const sisLinkPub = l => { let h=''; try{ h=new URL(l).hostname.toLowerCase(); }catch(_){ return null; }
  return /(^|\.)seeu\./.test(h) ? 'SEEU' : /(^|\.)eproc/.test(h) ? 'eproc' : /^pje[\w-]*\.trt\d+\.jus\.br$/.test(h) ? 'PJe-JT' : /^pje[\w-]*\.tj[a-z]{2}\.jus\.br$/.test(h) ? 'PJe' : null; };
const sisPubs = x => { const p=byId(S.processos,x.processo_id); const t=x.tribunal||'';
  const s = sisLinkPub(x.link) || p?.sistema || (/^TRT/i.test(t) ? 'PJe-JT' : null);
  return (s ? [s] : ['PJe']).filter(k=>LINK_SISTEMA[k] && k!=='eproc'); }; // sem botão para o eproc (pedido do escritório)
const sisPub = x => sisPubs(x)[0] || null;
// Copia o número e abre o sistema do tribunal numa aba própria (reaproveitada nos cliques seguintes),
// para conferir o prazo lá, principalmente nos processos sigilosos.
window.abrirSistemaPub = (id, s) => { const x=byId(S.publicacoes,id); s=s||sisPub(x); if(!LINK_SISTEMA[s]) return;
  if(x.numero){ const t=document.createElement('textarea'); t.value=x.numero; document.body.appendChild(t); t.select(); try{ document.execCommand('copy'); }catch(_){} t.remove(); }
  window.open(LINK_SISTEMA[s], 'tribunal_'+s);
  toast(x.numero ? `Número ${x.numero} copiado: cole na consulta do ${s}.` : 'Abrindo o '+s+'.'); };
const btSisPub = (x, cls='btn sm') => sisPubs(x).map(s=>`<button type="button" class="${cls}" onclick="abrirSistemaPub('${x.id}','${s}')" title="Copia o número do processo e abre o ${s}">↗ Acessar ${s}</button>`).join(' ');
async function criarEventoPub(pub, nota, datas){
  const p=byId(S.processos,pub.processo_id), cli=p?nomeCliPuro(p.cliente_id):'';
  const ini=(pub.tipo_documento||pub.tipo_comunicacao||'Intimação');
  const titulo = 'PRAZO · '+(cli||pub.numero||'')+' · '+ini;
  const {fim, evento} = datas || prazoPub(pub);
  const qual = pub.prazo_manual ? `Vencimento informado manualmente: ${isoBr(fim)}`+(pub.prazo_dias?` (prazo de ${pub.prazo_dias} ${rotContagem(pub)})`:'')+'.' : `Prazo de ${pub.prazo_dias} ${rotContagem(pub)}${pub.prazo_corridos&&pub.prazo_urgente?' (réu preso/urgente: corre no recesso)':''}, vencendo em ${isoBr(fim)}.`;
  const desc = `Cliente: ${cli||'processo não cadastrado'}\nProcesso: ${pub.numero||''} (${pub.tribunal||''} · ${pub.orgao||''})\nDisponibilizado no DJEN em ${isoBr(pub.data_disp)}. ${qual}\nEvento na agenda em ${isoBr(evento)}.`;
  const row={tipo:'prazo',titulo:titulo.slice(0,200),data:evento,descricao:juntarNotaPub(nota ?? notaDaDescPub(byId(S.eventos,pub.evento_id)?.descricao),desc),processo_id:pub.processo_id||null,cliente_id:p?.cliente_id||null};
  if(pub.evento_id && byId(S.eventos,pub.evento_id)){ await q(sb.from('eventos').update(row).eq('id',pub.evento_id)); Object.assign(byId(S.eventos,pub.evento_id),row); return {id:pub.evento_id, fim}; }
  const d=await q(sb.from('eventos').insert(row).select()); S.eventos.push(d[0]); return {id:d[0].id, fim};
}
let RPZ=0;
// Revisão dos prazos lançados antes da regra nova (recesso até 20/01 e feriados forenses).
// Só prazos em aberto, que ainda não venceram; o evento é refeito com a anotação preservada.
function prazosDesatualizados(){
  const h=hoje(), r=[];
  for(const x of S.publicacoes||[]){
    if(x.status!=='tratada' || !x.prazo_dias || !x.evento_id || x.prazo_manual) continue;
    const ev=byId(S.eventos,x.evento_id); if(!ev || ev.concluido) continue;
    const c=prazoPub(x); if(!c) continue;
    if(c.fim===x.data_fim && c.evento===ev.data) continue;
    if((x.data_fim||'')<h && c.fim<h) continue;
    r.push({x, ev, c});
  }
  return r.sort((a,b)=>a.c.fim.localeCompare(b.c.fim));
}
window.revisarPrazos = () => {
  const L=prazosDesatualizados(); if(!L.length) return toast('Todos os prazos em aberto já estão pela regra atual.');
  abrirModal(`<h3>Revisar prazos da agenda</h3>
  <p class="muted" style="margin-top:-6px;font-size:13px">Estes prazos foram lançados antes da regra atual (contagem a partir de 21/01 depois do recesso e feriados forenses: Carnaval, Cinzas, Semana Santa, Corpus Christi e 08/12). Confira e aplique. Se você mudou a data de algum de propósito, desmarque.</p>
  <div style="max-height:55vh;overflow:auto"><table><thead><tr><th></th><th>Processo</th><th>Prazo</th><th>Vencimento</th><th>Evento na agenda</th></tr></thead><tbody>
  ${L.map(({x,ev,c},i)=>{ const p=byId(S.processos,x.processo_id); const muda=(a,b)=>a===b?isoBr(b):`<s class="muted">${isoBr(a)||'—'}</s> → <b>${isoBr(b)}</b>`;
    return `<tr><td><input type="checkbox" class="rpSel" data-i="${i}" checked></td><td>${esc(p?nomeCli(p.cliente_id):'')}<div class="muted" style="font-size:12px">${esc(x.numero||'')} · disp. ${isoBr(x.data_disp)}</div></td><td>${x.prazo_dias} ${rotContagem(x)}</td><td>${muda(x.data_fim,c.fim)}</td><td>${muda(ev.data,c.evento)}</td></tr>`; }).join('')}
  </tbody></table></div>
  <div class="err" id="rpErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Agora não</button><button class="btn pri" id="rpOk">Aplicar nos marcados</button></div>`,{medio:true});
  $('#rpOk').onclick = async () => {
    const sel=[...document.querySelectorAll('.rpSel')].filter(b=>b.checked).map(b=>L[+b.dataset.i]);
    if(!sel.length){ $('#rpErr').textContent='Marque pelo menos um prazo.'; return; }
    $('#rpOk').disabled=true; let ok=0;
    try{
      for(const {x} of sel){ const e=await criarEventoPub(x); await q(sb.from('publicacoes').update({data_fim:e.fim}).eq('id',x.id)); x.data_fim=e.fim; ok++; }
      toast(`${ok} prazo(s) atualizado(s) na agenda.`); modalSujo=false; fecharModal(); render();
    } catch(e){ $('#rpErr').textContent=`${ok} atualizado(s); erro no seguinte: ${e.message||e}`; $('#rpOk').disabled=false; }
  };
};
// A busca no DJEN é feita pelo servidor (função "publicacoes"), a mesma que roda todo dia às 7h.
// Aqui só pedimos a busca (período e aba opcionais) e recarregamos a lista.
window.buscarPublicacoes = async (silencioso=false, per=null) => {
  if(!pode('agenda','editar')) return;
  let j;
  try{
    const { data:{session} } = await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL+'/functions/v1/publicacoes',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+SUPABASE_ANON_JWT,apikey:SUPABASE_ANON_JWT,'x-user-token':session.access_token},
      body:JSON.stringify({acao:'buscar', de:per?.de||null, ate:per?.ate||null, escopo:per?.escopo||null})});
    j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.erro||('erro '+r.status));
  }catch(e){ if(!silencioso) toast('Publicações: '+e.message); return 0; }
  const novos=j.novos||0, erros=j.erros||[];
  if(novos){ const {data}=await sb.from('publicacoes').select('*').order('data_disp',{ascending:false}).limit(1000); if(data) S.publicacoes=data; gerarAndamentosPub().catch(()=>{}); }
  if(!per && !erros.length) await salvarPref('djen_ultima_busca', hoje());
  if(erros.length) toast('Publicações: '+erros[0]);
  else if(novos || !silencioso) toast(novos ? `${novos} publicação(ões) nova(s). O prazo vai para a agenda quando você tratar cada uma.` : 'Nenhuma publicação nova.');
  if(novos || !silencioso) render();
  return novos;
};
VIEWS.p_publicacoes = () => {
  const b=PUBF.busca.toLowerCase(), h=hoje(), d=x=>x.data_disp||'', f=x=>x.data_fim||'', cliDe=x=>byId(S.processos,x.processo_id)?.cliente_id||'';
  const orig=x=>x.origem||'minha'; PUBF.origem=PUBF.origem||'minha';
  let P=S.publicacoes.filter(x=>orig(x)===PUBF.origem); if(PUBF.status) P=P.filter(x=>x.status===PUBF.status);
  if(PUBF.origem==='cliente' && PUBF.alerta) P=P.filter(x=>x.sem_advogado || /edital/i.test((x.tipo_comunicacao||'')+' '+(x.tipo_documento||'')));
  if(b) P=P.filter(x=>buscaOk((x.numero||'')+' '+txtPub(x)+' '+(x.orgao||'')+' '+nomeCli(cliDe(x)),b));
  // data de disponibilização
  if(PUBF.per==='hoje') P=P.filter(x=>d(x)===h);
  else if(PUBF.per==='ontem') P=P.filter(x=>d(x)===addDias(h,-1));
  else if(PUBF.per==='semana') P=P.filter(x=>d(x)>=inicioSemana(h) && d(x)<=h);
  else if(PUBF.per==='mes') P=P.filter(x=>d(x).slice(0,7)===h.slice(0,7));
  else if(PUBF.per==='periodo'){ if(PUBF.de) P=P.filter(x=>d(x)>=PUBF.de); if(PUBF.ate) P=P.filter(x=>d(x)<=PUBF.ate); }
  // vencimento do prazo
  if(PUBF.venc==='atras') P=P.filter(x=>f(x) && f(x)<h);
  else if(PUBF.venc==='hoje') P=P.filter(x=>f(x)===h);
  else if(PUBF.venc==='7') P=P.filter(x=>f(x)>=h && f(x)<=addDias(h,7));
  else if(PUBF.venc==='15') P=P.filter(x=>f(x)>=h && f(x)<=addDias(h,15));
  else if(PUBF.venc==='periodo'){ if(PUBF.vde) P=P.filter(x=>f(x)>=PUBF.vde); if(PUBF.vate) P=P.filter(x=>f(x) && f(x)<=PUBF.vate); }
  if(PUBF.tribunal) P=P.filter(x=>x.tribunal===PUBF.tribunal);
  if(PUBF.tipo) P=P.filter(x=>(x.tipo_documento||x.tipo_comunicacao||'')===PUBF.tipo);
  if(PUBF.orgao) P=P.filter(x=>x.orgao===PUBF.orgao);
  if(PUBF.cli) P=P.filter(x=>cliDe(x)===PUBF.cli);
  if(PUBF.vinc==='com') P=P.filter(x=>x.processo_id); else if(PUBF.vinc==='sem') P=P.filter(x=>!x.processo_id);
  if(PUBF.agenda){ const ev=x=>byId(S.eventos,x.evento_id); P=P.filter(x=> PUBF.agenda==='sem' ? !ev(x) : PUBF.agenda==='aberto' ? ev(x)&&!ev(x).concluido : ev(x)&&ev(x).concluido); }
  if(PUBF.pres) P=P.filter(x=>x.prazo_presumido);
  if(PUBF.ord==='prazo') P.sort((a,c)=>(f(a)||'9999').localeCompare(f(c)||'9999')); else if(PUBF.ord==='antigas') P.sort((a,c)=>d(a).localeCompare(d(c))); else P.sort((a,c)=>d(c).localeCompare(d(a)));
  const uniq=k=>[...new Set(S.publicacoes.map(k).filter(Boolean))].sort((a,c)=>a.localeCompare(c));
  const tribs=uniq(x=>x.tribunal), tipos=uniq(x=>x.tipo_documento||x.tipo_comunicacao), orgaos=uniq(x=>x.orgao);
  const clis=[...new Set(S.publicacoes.map(cliDe).filter(Boolean))].map(id=>[id,nomeCli(id)]).sort((a,c)=>a[1].localeCompare(c[1]));
  const n={nova:S.publicacoes.filter(x=>x.status==='nova'&&orig(x)===PUBF.origem).length, minha:S.publicacoes.filter(x=>x.status==='nova'&&orig(x)==='minha').length, cliente:S.publicacoes.filter(x=>x.status==='nova'&&orig(x)==='cliente').length, outro:S.publicacoes.filter(x=>x.status==='nova'&&orig(x)==='outro').length};
  const ativos=['busca','tribunal','per','venc','vinc','pres','cli','tipo','orgao','agenda'].filter(k=>PUBF[k]).length + (PUBF.ord!=='disp'?1:0);
  const sel=(k,opts,ph,w)=>`<select onchange="PUBF.${k}=this.value;VIEWS.p_publicacoes()" ${w?`style="max-width:${w}px"`:''}><option value="">${ph}</option>${opts.map(o=>{ const [v,t]=Array.isArray(o)?o:[o,o]; return `<option value="${esc(v)}" ${PUBF[k]===v?'selected':''}>${esc(t)}</option>`; }).join('')}</select>`;
  const lab=t=>`<span class="muted" style="font-size:12.5px;min-width:110px">${t}</span>`;
  const avancados = `<div class="card no-print" style="margin-bottom:14px;display:grid;gap:10px">
    <div class="filters" style="margin:0">${lab('Disponibilização')}${sel('per',[['hoje','Hoje'],['ontem','Ontem'],['semana','Nesta semana'],['mes','Neste mês'],['periodo','Período / dia...']],'Qualquer data')}
      ${PUBF.per==='periodo'?`<input type="date" value="${PUBF.de}" title="De" onchange="PUBF.de=this.value;VIEWS.p_publicacoes()"><span class="muted">até</span><input type="date" value="${PUBF.ate}" title="Até (para um dia só, repita a data)" onchange="PUBF.ate=this.value;VIEWS.p_publicacoes()">`:''}</div>
    <div class="filters" style="margin:0">${lab('Vencimento do prazo')}${sel('venc',[['atras','Prazo vencido'],['hoje','Vence hoje'],['7','Vence em 7 dias'],['15','Vence em 15 dias'],['periodo','Período...']],'Qualquer vencimento')}
      ${PUBF.venc==='periodo'?`<input type="date" value="${PUBF.vde}" onchange="PUBF.vde=this.value;VIEWS.p_publicacoes()"><span class="muted">até</span><input type="date" value="${PUBF.vate}" onchange="PUBF.vate=this.value;VIEWS.p_publicacoes()">`:''}</div>
    <div class="filters" style="margin:0">${lab('Origem')}${sel('tribunal',tribs,'Todos os tribunais')}${sel('orgao',orgaos,'Todos os órgãos / varas',280)}${sel('tipo',tipos,'Todos os tipos de documento',240)}</div>
    <div class="filters" style="margin:0">${lab('Cliente e processo')}${sel('cli',clis,'Todos os clientes',260)}${sel('vinc',[['com','Vinculadas a processo'],['sem','Sem processo cadastrado']],'Com e sem processo')}${sel('agenda',[['aberto','Prazo em aberto na agenda'],['concluido','Prazo concluído'],['sem','Sem evento na agenda']],'Qualquer situação na agenda')}</div>
    <div class="filters" style="margin:0">${lab('Outros')}<label class="chk" style="margin:0"><input type="checkbox" ${PUBF.pres?'checked':''} onchange="PUBF.pres=this.checked;VIEWS.p_publicacoes()"> Só prazo não identificado</label>
      <span class="muted" style="font-size:12.5px;margin-left:12px">Ordenar</span><select onchange="PUBF.ord=this.value;VIEWS.p_publicacoes()">${[['disp','Mais recentes primeiro'],['antigas','Mais antigas primeiro'],['prazo','Prazo mais próximo']].map(([v,t])=>`<option value="${v}" ${PUBF.ord===v?'selected':''}>${t}</option>`).join('')}</select>
      <span class="grow"></span>${ativos?`<button class="btn sm" onclick="Object.assign(PUBF,PUBF0());VIEWS.p_publicacoes()">Limpar filtros</button>`:''}</div>
  </div>`;
  $('#view').innerHTML = `<div class="seg" style="margin-bottom:12px">${[['minha','Minhas publicações',n.minha],['cliente','Clientes e processos monitorados',n.cliente],['outro','Outros advogados',n.outro]].map(([k,t,c])=>`<button class="${PUBF.origem===k?'on':''}" onclick="PUBF.origem='${k}';VIEWS.p_publicacoes()">${t}${c?` <span class="pill ${k==='cliente'?'neg':'neu'}" style="font-size:11px;padding:0 6px">${c}</span>`:''}</button>`).join('')}</div>
  ${PUBF.origem==='cliente'?`<div class="card" style="margin-bottom:12px;font-size:13px;background:#f4f7fc">Publicações dos clientes (${S.clientes.filter(c=>c.monitorar_djen).length}) e processos (${S.processos.filter(c=>c.monitorar_djen).length}) marcados com <b>Monitorar publicações</b> no cadastro. Não lançam prazo na agenda. <b>⚠ Sem advogado</b>: a comunicação foi dirigida ao cliente sem advogado vinculado. <label class="chk" style="display:inline-flex;margin:0 0 0 10px"><input type="checkbox" ${PUBF.alerta?'checked':''} onchange="PUBF.alerta=this.checked;VIEWS.p_publicacoes()"> Só editais e sem advogado</label></div>`:''}
  ${PUBF.origem==='outro'?`<div class="card" style="margin-bottom:12px;font-size:13px;background:#f4f7fc">Publicações das OABs e nomes de <b>outros advogados</b> cadastrados em Monitoramento. O prazo é calculado, mas <b>não</b> é lançado na agenda.</div>`:''}
  ${PUBF.origem==='minha'&&pode('agenda','editar')&&(RPZ=prazosDesatualizados().length)?`<div class="card" style="margin-bottom:12px;font-size:13px;background:#fff6e5;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>⚠ <b>${RPZ} prazo(s)</b> em aberto na agenda foram calculados pela regra antiga (recesso e feriados forenses).</span><button class="btn sm pri" onclick="revisarPrazos()">Revisar prazos</button></div>`:''}
  <div class="filters">
    <div class="seg">${[['nova','Novas ('+n.nova+')'],['tratada','Tratadas'],['ignorada','Ignoradas'],['','Todas']].map(([k,v])=>`<button class="${PUBF.status===k?'on':''}" onclick="PUBF.status='${k}';VIEWS.p_publicacoes()">${v}</button>`).join('')}</div>
    <input id="pbB" placeholder="Buscar nº, cliente, texto..." value="${esc(PUBF.busca)}" style="min-width:220px">
    <span class="muted" style="font-size:12.5px">${P.length} publicação(ões)</span>${ativos||PUBF.alerta?`<button class="btn sm" onclick="Object.assign(PUBF,PUBF0(),{alerta:false});VIEWS.p_publicacoes()" title="Limpa busca e filtros (mantém a aba e a situação)">✕ Limpar filtros</button>`:''}
    <span class="grow"></span><span class="muted" style="font-size:12.5px">Última busca: ${isoBr(lerPref('djen_ultima_busca'))||'nunca'} · OAB ${oabsMonitoradas().map(o=>o.num+'/'+o.uf).join(', ')} e nome ${nomesMonitorados().join(', ')}</span>
    ${ehDono()?`<button class="btn" onclick="formOabs()">Monitoramento</button>`:''}<span class="muted" style="font-size:12.5px" title="Opcional. Sem datas, busca desde a última busca até hoje. A busca vale só para a aba aberta.">Período</span><input type="date" id="pbDe" value="${PUBF.bDe||''}" title="De (opcional)" style="max-width:140px"><span class="muted">a</span><input type="date" id="pbAte" value="${PUBF.bAte||''}" title="Até (opcional)" style="max-width:140px"><button class="btn pri" id="pbBuscar" title="Busca só na aba aberta">Buscar agora${PUBF.origem==='cliente'?' (monitorados)':PUBF.origem==='outro'?' (outros advogados)':' (minhas)'}</button></div>
  ${caixaFiltros('pub', avancados, ativos)}
  ${P.length&&pode('agenda','editar')?`<div class="row" style="gap:8px;margin:0 0 10px;flex-wrap:wrap;align-items:center"><label class="chk" style="margin:0"><input type="checkbox" id="pubTodas" onchange="selPubTodas(this.checked)"> Selecionar todas (${P.length})</label>
    <span id="pubLote" class="hidden" style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap"><b id="pubLoteN" style="font-size:13px"></b><button class="btn sm pri" onclick="statusPubLote('tratada')">Marcar tratadas</button><button class="btn sm" onclick="statusPubLote('ignorada')">Ignorar</button><button class="btn sm" onclick="statusPubLote('nova')">Voltar para novas</button><button class="btn sm" onclick="selPubTodas(false)">Limpar seleção</button></span></div>`:''}
  ${P.map(cardPub).join('') || `<div class="card empty">${PUBF.status==='nova'&&!ativos?'Nenhuma publicação nova. Clique em "Buscar agora".':'Nenhuma publicação com esses filtros.'}</div>`}`;
  [...PUBSEL].forEach(id=>{ if(!P.some(x=>x.id===id)) PUBSEL.delete(id); }); pintaSelPub();
  $('#pbDe').onchange=()=>PUBF.bDe=$('#pbDe').value; $('#pbAte').onchange=()=>PUBF.bAte=$('#pbAte').value;
  $('#pbBuscar').onclick=async()=>{ const de=$('#pbDe').value, ate=$('#pbAte').value;
    if((de&&!ate)||(!de&&ate)){ toast('Preencha as duas datas do período, ou deixe as duas em branco.'); return; }
    if(de&&ate&&de>ate){ toast('A data inicial é depois da final.'); return; }
    if(de&&ate&&(new Date(ate)-new Date(de))/86400000>92){ toast('Período máximo de 3 meses por busca.'); return; }
    $('#pbBuscar').disabled=true; $('#pbBuscar').textContent='Buscando...'; try{ await buscarPublicacoes(false, {de:de||null, ate:ate||null, escopo:PUBF.origem||'minha'}); }finally{ VIEWS.p_publicacoes(); } };
  let t; $('#pbB').oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ PUBF.busca=$('#pbB').value; VIEWS.p_publicacoes(); const x=$('#pbB'); x.focus(); x.setSelectionRange(x.value.length,x.value.length); },300); };
};
function cardPub(x){
  if((x.origem||'minha')==='cliente') return cardPubCli(x);
  const p=byId(S.processos,x.processo_id), ev=byId(S.eventos,x.evento_id), ed=pode('agenda','editar');
  const pols=(x.destinatarios||[]).map(d=>d.nome).filter(Boolean).slice(0,4).join(', ');
  return `<div class="card" style="margin-bottom:12px;${x.status==='nova'?'border-left:4px solid #d4a017':''}">
  <div class="row" style="align-items:flex-start;gap:12px">${selPubBox(x)}
    <div class="grow"><div><b>${isoBr(x.data_disp)}</b> · ${esc(x.tribunal||'')} · ${esc(x.tipo_documento||x.tipo_comunicacao||'')} ${x.status!=='nova'?`<span class="pill neu">${x.status==='tratada'?'tratada':'ignorada'}</span>`:''}</div>
      <div style="margin-top:3px"><b class="num-copiar" onclick="copiar(${jsArg(x.numero||'')})" title="Copiar">${esc(x.numero||'')} <span class="muted" style="font-size:11px">⧉</span></b> ${p?`· <a style="cursor:pointer;text-decoration:underline" onclick="abrirProcesso('${p.id}')">${esc(nomeCli(p.cliente_id))}</a>`:`<span class="pill late">processo não cadastrado</span>`}</div>
      <div class="muted" style="font-size:12.5px">${esc(x.classe||'')} · ${esc(x.orgao||'')}${pols?' · '+esc(pols):''}</div></div>
    <div style="text-align:right;min-width:190px">${x.prazo_dias||x.prazo_manual?`<div style="font-weight:600">${x.prazo_manual?'Vencimento manual'+(x.prazo_dias?` · ${x.prazo_dias} ${rotContagem(x)}`:''):x.prazo_dias+' '+rotContagem(x)}${ev?'':' <span class="muted" style="font-weight:400">(a confirmar)</span>'}</div>
      <div class="muted" style="font-size:12.5px">vence ${isoBr(prazoPub(x).fim)}${ev?` · agenda ${isoBr(ev.data)}`:' · fora da agenda'}</div>`:`<div class="neg" style="font-weight:600">Prazo não identificado</div><div class="muted" style="font-size:12.5px">${ev?'agenda '+isoBr(ev.data):'informe ao tratar'}</div>`}</div></div>
  <details style="margin-top:8px"><summary style="cursor:pointer;color:var(--accent)">Ver texto da publicação</summary><div style="white-space:pre-wrap;font-size:13px;margin-top:6px;max-height:340px;overflow:auto;background:#fafbfc;padding:10px;border-radius:8px">${esc(txtPub(x))}</div></details>
  <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
    ${/^https:\/\//i.test(x.link||'')?`<a class="btn sm" target="_blank" rel="noopener" href="${esc(x.link)}">Abrir documento</a>`:''}${btSisPub(x)}
    ${!p&&pode('processos','editar')?`<button class="btn sm pri" onclick="vincularPub('${x.id}')">Vincular a processo existente</button><button class="btn sm" onclick="cadastrarDaPub('${x.id}')">Cadastrar como processo novo</button>`:''}
    ${p&&andDaPub(x)?`<span class="pill ok" title="A publicação já está nos andamentos do processo">✓ nos andamentos</span>`:p&&pode('processos','editar')?`<button class="btn sm" onclick="andamentoDaPub('${x.id}')">Registrar como andamento</button>`:''}
    <span class="grow"></span>
    ${ed&&(x.origem||'minha')==='minha'?`<button class="btn sm ${x.status==='tratada'?'':'pri'}" onclick="tratarPub('${x.id}')">${x.status==='tratada'?'Alterar prazo':'Tratar'}</button>`:''}
    ${ed&&(x.origem||'minha')!=='minha'&&x.status!=='tratada'?`<button class="btn sm pri" onclick="statusPub('${x.id}','tratada')">Marcar tratada</button>`:''}
    ${ed&&x.status==='nova'?`<button class="btn sm" onclick="statusPub('${x.id}','ignorada')">Ignorar</button>`:''}
    ${ed&&x.status!=='nova'?`<button class="btn sm" onclick="statusPub('${x.id}','nova')">Voltar para novas</button>`:''}</div></div>`;
}
function cardPubCli(x){
  const p=byId(S.processos,x.processo_id), c=byId(S.clientes,x.cliente_monitorado_id), ed=pode('agenda','editar');
  const edital=/edital/i.test((x.tipo_comunicacao||'')+' '+(x.tipo_documento||'')), pols=(x.destinatarios||[]).map(d=>d.nome).filter(Boolean).slice(0,5).join(', ');
  return `<div class="card" style="margin-bottom:12px;${x.status==='nova'?`border-left:4px solid ${x.sem_advogado||edital?'#c0392b':'#d4a017'}`:''}">
  <div class="row" style="align-items:flex-start;gap:12px">${selPubBox(x)}<div class="grow">
    <div><b>${isoBr(x.data_disp)}</b> · ${esc(x.tribunal||'')} · ${esc(x.tipo_documento||x.tipo_comunicacao||'')} ${edital?'<span class="pill neg">EDITAL</span>':''} ${x.sem_advogado?'<span class="pill neg">⚠ sem advogado</span>':''} ${x.status!=='nova'?`<span class="pill neu">${x.status==='tratada'?'tratada':'ignorada'}</span>`:''}</div>
    <div style="margin-top:3px"><b class="num-copiar" onclick="copiar(${jsArg(x.numero||'')})" title="Copiar">${esc(x.numero||'')} <span class="muted" style="font-size:11px">⧉</span></b> · ${/^processo /.test(x.oab||'')?'processo monitorado · cliente':'cliente monitorado'}: ${c?`<a style="cursor:pointer;text-decoration:underline" onclick="formCliente('${c.id}')">${esc(c.nome)}</a>`:'—'} ${p?`· <a style="cursor:pointer;text-decoration:underline" onclick="abrirProcesso('${p.id}')">processo cadastrado</a>`:'<span class="muted">· processo não cadastrado</span>'}</div>
    <div class="muted" style="font-size:12.5px">${esc(x.classe||'')} · ${esc(x.orgao||'')}${pols?' · partes: '+esc(pols):''}</div></div></div>
  <details style="margin-top:8px"><summary style="cursor:pointer;color:var(--accent)">Ver texto da publicação</summary><div style="white-space:pre-wrap;font-size:13px;margin-top:6px;max-height:340px;overflow:auto;background:#fafbfc;padding:10px;border-radius:8px">${esc(txtPub(x))}</div></details>
  <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
    ${/^https:\/\//i.test(x.link||'')?`<a class="btn sm" target="_blank" rel="noopener" href="${esc(x.link)}">Abrir documento</a>`:''}${btSisPub(x)}
    ${!p&&pode('processos','editar')?`<button class="btn sm pri" onclick="cadastrarDaPub('${x.id}')">Cadastrar como processo</button><button class="btn sm" onclick="vincularPub('${x.id}')">Vincular a processo existente</button>`:''}
    <span class="grow"></span>
    ${ed&&x.status!=='tratada'?`<button class="btn sm pri" onclick="statusPub('${x.id}','tratada')">Marcar tratada</button>`:''}
    ${ed&&x.status==='nova'?`<button class="btn sm" onclick="statusPub('${x.id}','ignorada')">Ignorar (não é do cliente)</button>`:''}
    ${ed&&x.status!=='nova'?`<button class="btn sm" onclick="statusPub('${x.id}','nova')">Voltar para novas</button>`:''}</div></div>`;
}
const PUBSEL = new Set();
const selPubBox = x => pode('agenda','editar') ? `<input type="checkbox" class="pubSel" data-id="${x.id}" ${PUBSEL.has(x.id)?'checked':''} onchange="selPub('${x.id}',this.checked)" title="Selecionar" style="width:18px;height:18px;margin-top:2px;cursor:pointer;flex:none">` : '';
window.selPub = (id, on) => { on ? PUBSEL.add(id) : PUBSEL.delete(id); pintaSelPub(); };
window.selPubTodas = on => { document.querySelectorAll('.pubSel').forEach(c=>{ c.checked=on; on ? PUBSEL.add(c.dataset.id) : PUBSEL.delete(c.dataset.id); }); pintaSelPub(); };
function pintaSelPub(){ const b=$('#pubLote'); if(!b) return; const vis=[...document.querySelectorAll('.pubSel')], n=vis.filter(c=>c.checked).length;
  b.classList.toggle('hidden', !n); $('#pubLoteN').textContent=n+' selecionada(s)'; const t=$('#pubTodas'); if(t){ t.checked=!!vis.length && n===vis.length; t.indeterminate=n>0 && n<vis.length; } }
// atos: tratar/ignorar conta uma vez por publicação; voltar para "nova" desfaz
const atoPub = (L, st, desc) => {
  const ids=L.map(x=>x.id); if(!ids.length) return;
  if(st==='nova'){ desfazerAto(['pub_tratada','pub_ignorada'], ids); return; }
  const tipo=st==='tratada'?'pub_tratada':'pub_ignorada';
  desfazerAto(tipo==='pub_tratada'?'pub_ignorada':'pub_tratada', ids);
  registrarAtos(L.map(x=>{ const p=byId(S.processos,x.processo_id); return {tipo, ref_id:x.id, processo_id:x.processo_id||null, cliente_id:p?.cliente_id||null,
    descricao:(desc||(st==='tratada'?'Só ciência':'Ignorada'))+' · '+(x.tipo_documento||x.tipo_comunicacao||'Intimação')+(x.numero?' · '+x.numero:'')}; }), true);
};
window.statusPubLote = async st => {
  const ids=[...document.querySelectorAll('.pubSel:checked')].map(c=>c.dataset.id); if(!ids.length) return;
  const L=ids.map(id=>byId(S.publicacoes,id)).filter(Boolean);
  const evs = st==='ignorada' ? L.filter(x=>x.evento_id && byId(S.eventos,x.evento_id) && !byId(S.eventos,x.evento_id).concluido).map(x=>x.evento_id) : [];
  const exec = async () => {
    if(evs.length){ await q(sb.from('eventos').delete().in('id',evs)); S.eventos=S.eventos.filter(e=>!evs.includes(e.id)); }
    for(let i=0;i<ids.length;i+=100){ const parte=ids.slice(i,i+100), upd=evs.length?{status:st,evento_id:null}:{status:st};
      if(evs.length){ const a=parte.filter(id=>evs.includes(byId(S.publicacoes,id)?.evento_id)), o=parte.filter(id=>!a.includes(id)); if(a.length) await q(sb.from('publicacoes').update({status:st,evento_id:null}).in('id',a)); if(o.length) await q(sb.from('publicacoes').update({status:st}).in('id',o)); }
      else await q(sb.from('publicacoes').update(upd).in('id',parte)); }
    L.forEach(x=>{ if(evs.includes(x.evento_id)) x.evento_id=null; x.status=st; }); atoPub(L, st);
    ids.forEach(id=>PUBSEL.delete(id)); toast(`${ids.length} publicação(ões) ${st==='tratada'?'marcada(s) como tratada(s)':st==='ignorada'?'ignorada(s)':'de volta para novas'}.`); render();
  };
  if(evs.length) return confirmar(`Ignorar ${ids.length} publicação(ões)? ${evs.length} prazo(s) lançado(s) na agenda também será(ão) apagado(s).`, exec);
  await exec();
};
window.statusPub = async (id, st) => {
  const x=byId(S.publicacoes,id);
  if(st==='ignorada' && x.evento_id && byId(S.eventos,x.evento_id) && !byId(S.eventos,x.evento_id).concluido){
    return confirmar('Ignorar esta publicação? O prazo lançado na agenda também será apagado.', async()=>{ await q(sb.from('eventos').delete().eq('id',x.evento_id)); S.eventos=S.eventos.filter(e=>e.id!==x.evento_id); await q(sb.from('publicacoes').update({status:st,evento_id:null}).eq('id',id)); Object.assign(x,{status:st,evento_id:null}); atoPub([x],st); render(); }); }
  await q(sb.from('publicacoes').update({status:st}).eq('id',id)); x.status=st; atoPub([x],st); render();
};
// Tratar publicação: confirma o prazo, escolhe úteis/corridos e lança o evento na agenda
window.tratarPub = id => {
  const x=byId(S.publicacoes,id), p=byId(S.processos,x.processo_id), ev=byId(S.eventos,x.evento_id);
  const corr = x.evento_id||x.status==='tratada' ? !!x.prazo_corridos : (x.prazo_corridos || criminalPub(x));
  abrirModal(`<h3>Tratar publicação</h3>
  <p class="muted" style="margin-top:-6px;font-size:13px">${p?esc(nomeCli(p.cliente_id))+' · ':''}${esc(x.tipo_documento||x.tipo_comunicacao||'')} · disponibilizada em ${isoBr(x.data_disp)}</p>
  ${x.numero?`<button type="button" class="btn" id="tpNum" title="Clique para copiar" style="width:100%;display:flex;justify-content:space-between;font-family:ui-monospace,Consolas,monospace;font-size:14px;background:#f4f7fc;margin-bottom:12px"><span>${esc(x.numero)}</span><span class="muted" id="tpNumC" style="font-family:system-ui;font-size:12px">📋 copiar</span></button>`:''}
  ${sisPub(x)?`<div style="margin:-4px 0 12px">${btSisPub(x)} <span class="muted" style="font-size:12.5px">copia o número e abre o sistema para conferir o prazo</span></div>`:''}
  <div class="fgrid"><label class="f"><span>Prazo (dias)</span><input type="number" id="tpDias" min="1" max="365" value="${x.prazo_dias||''}" placeholder="${x.prazo_dias?'':'não identificado no texto'}"></label>
  <label class="f"><span>Contagem</span><select id="tpModo"><option value="uteis" ${corr?'':'selected'}>Dias úteis (cível, CPC)</option><option value="corridos" ${corr?'selected':''}>Dias corridos (criminal, CPP)</option></select></label></div>
  <label class="chk" id="tpUrgW"><input type="checkbox" id="tpUrg" ${x.prazo_urgente?'checked':''}> Réu preso / urgente (corre também no recesso de 20/12 a 20/01)</label>
  <label class="chk"><input type="checkbox" id="tpSem"> Sem prazo (só ciência): trata sem lançar na agenda${ev?' e apaga o evento já lançado':''}</label>
  ${p&&pode('processos','editar')?(andDaPub(x)?`<p class="muted" style="font-size:12.5px;margin:4px 0">✓ Esta publicação já está nos andamentos do processo. A anotação, se houver, é acrescentada a ele.</p><input type="checkbox" id="tpAnd" checked hidden>`:`<label class="chk"><input type="checkbox" id="tpAnd" ${x.status==='tratada'?'':'checked'}> Registrar também como andamento do processo</label>`):''}
  <div class="card" id="tpPrev" style="margin:10px 0 6px;font-size:13.5px;background:#f4f7fc"></div>
  <div class="fgrid" id="tpDatas"><label class="f"><span>Vencimento</span><input type="date" id="tpFim"></label>
  <label class="f"><span>Evento na agenda</span><input type="date" id="tpEv"></label></div>
  <div class="muted" id="tpManInfo" style="font-size:12.5px;margin:-4px 0 8px"></div>
  <label class="f"><span>Anotação (vai para o evento da agenda e para o andamento)</span><textarea id="tpNota" rows="3" data-rico placeholder="Ex.: pedir documentos ao cliente antes do prazo">${esc(notaDaDescPub(ev?.descricao))}</textarea></label>
  <div class="err" id="tpErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="tpOk">Salvar e marcar tratada</button></div>`,{medio:true});
  const prev = () => {
    const sem=$('#tpSem').checked, n=Number($('#tpDias').value), cr=$('#tpModo').value==='corridos';
    $('#tpUrgW').style.display = cr ? '' : 'none'; ['#tpDias','#tpModo','#tpUrg'].forEach(s=>$(s).disabled=sem);
    $('#tpDatas').style.display = $('#tpManInfo').style.display = sem ? 'none' : '';
    if(sem){ $('#tpPrev').innerHTML='Nenhum evento será lançado na agenda.'; return; }
    const c = n>0 ? calcPrazo(x.data_disp, n, cr, cr&&$('#tpUrg').checked) : null; CALC=c;
    if(!manFim && c) $('#tpFim').value=c.fim;
    if(!manEv){ const f=$('#tpFim').value; $('#tpEv').value = !manFim && c ? c.evento : (f ? antUtil(f) : ''); }
    $('#tpPrev').innerHTML = c ? `Publicação: <b>${isoBr(c.publicacao)}</b> · início da contagem: <b>${isoBr(c.inicio)}</b><br>Vencimento calculado: <b>${isoBr(c.fim)}</b> · evento: <b>${isoBr(c.evento)}</b> (1 dia útil antes)`
      : '<span class="neg">Informe o prazo em dias</span> ou digite o vencimento abaixo.';
    const difer = (manFim||manEv) && (!c || $('#tpFim').value!==c.fim || $('#tpEv').value!==c.evento);
    $('#tpManInfo').innerHTML = difer ? `✎ Datas alteradas por você${c?' · <a href="#" id="tpReset">usar as calculadas</a>':''}` : 'Pode alterar as datas, se quiser outro vencimento.';
    if($('#tpReset')) $('#tpReset').onclick=ev=>{ ev.preventDefault(); manFim=manEv=false; prev(); };
  };
  let manFim=!!(x.prazo_manual&&x.data_fim), manEv=!!(x.prazo_manual&&ev), CALC=null;
  if(manFim) $('#tpFim').value=x.data_fim; if(manEv) $('#tpEv').value=ev.data;
  if(!manFim && ev && x.data_fim && prazoPub(x) && ev.data!==prazoPub(x).evento){ manEv=true; $('#tpEv').value=ev.data; }
  ['#tpDias','#tpModo','#tpUrg','#tpSem'].forEach(s=>{ $(s).oninput=prev; $(s).onchange=prev; });
  $('#tpFim').oninput=$('#tpFim').onchange=()=>{ manFim=true; prev(); };
  $('#tpEv').oninput=$('#tpEv').onchange=()=>{ manEv=true; prev(); }; prev();
  if($('#tpNum')) $('#tpNum').onclick=async()=>{ const n=x.numero; try{ await navigator.clipboard.writeText(n); }catch(_){ const t=document.createElement('textarea'); t.value=n; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } $('#tpNumC').textContent='✓ copiado'; toast('Número copiado: '+n); };
  $('#tpOk').onclick = async () => {
    const sem=$('#tpSem').checked, n=Number($('#tpDias').value), cr=$('#tpModo').value==='corridos', urg=cr&&$('#tpUrg').checked;
    const fim=$('#tpFim').value, evd=$('#tpEv').value;
    if(!sem && !(n>0) && !fim){ $('#tpErr').textContent='Informe o prazo em dias, digite o vencimento ou marque "Sem prazo".'; return; }
    if(!sem && (!fim || !evd)){ $('#tpErr').textContent='Preencha o vencimento e a data do evento na agenda.'; return; }
    if(!sem && fim < x.data_disp){ $('#tpErr').textContent='O vencimento não pode ser antes da disponibilização ('+isoBr(x.data_disp)+').'; return; }
    if(!sem && evd > fim){ $('#tpErr').textContent='O evento na agenda deve ser no vencimento ou antes dele.'; return; }
    const man = !sem && (!CALC || fim!==CALC.fim || evd!==CALC.evento);
    const nota=$('#tpNota').value.trim();
    if(nota && sem && !$('#tpAnd')?.checked){ $('#tpErr').textContent=$('#tpAnd')?'Sem prazo não há evento na agenda: marque "Registrar também como andamento" para guardar a anotação.':'Sem prazo e sem processo cadastrado, a anotação não tem onde ser guardada.'; return; }
    $('#tpOk').disabled=true;
    try{
      if(sem){
        if(x.evento_id && byId(S.eventos,x.evento_id)){ await q(sb.from('eventos').delete().eq('id',x.evento_id)); S.eventos=S.eventos.filter(e=>e.id!==x.evento_id); }
        await q(sb.from('publicacoes').update({status:'tratada',evento_id:null}).eq('id',id)); Object.assign(x,{status:'tratada',evento_id:null});
        toast('Publicação tratada, sem prazo na agenda.'); atoPub([x],'tratada','Só ciência');
      } else {
        const upd={prazo_dias:n>0?n:null, prazo_presumido:false, prazo_corridos:cr, prazo_urgente:urg, prazo_manual:man};
        if(!man && !x.prazo_manual) delete upd.prazo_manual; // sem a migração 57 o fluxo normal continua funcionando
        await q(sb.from('publicacoes').update(upd).eq('id',id));
        Object.assign(x,upd,{prazo_manual:man});
        const e=await criarEventoPub(x, nota, {fim, evento:evd});
        await q(sb.from('publicacoes').update({evento_id:e.id,data_fim:e.fim,status:'tratada'}).eq('id',id));
        Object.assign(x,{evento_id:e.id,data_fim:e.fim,status:'tratada'});
        atoPub([x],'tratada','Prazo até '+isoBr(e.fim));
        toast(`${man?'Vencimento informado':`Prazo de ${n} ${cr?'dias corridos':'dias úteis'}`}: vence ${isoBr(e.fim)}. Evento lançado em ${isoBr(byId(S.eventos,e.id)?.data)}.`);
      }
      if($('#tpAnd')?.checked) await andamentoDaPub(id, nota, true);
      modalSujo=false; fecharModal(); render();
    } finally { const b=$('#tpOk'); if(b) b.disabled=false; }
  };
};
window.ajustarPrazoPub = window.tratarPub;
window.cadastrarDaPub = id => { const x=byId(S.publicacoes,id);
  formProcesso(null,{numero:x.numero,tribunal:x.tribunal,vara:x.orgao,sistema:x.tribunal==='TJMG'?'eproc':'PJe'});
  const obs=setInterval(async()=>{ if(!$('#modal').classList.contains('hidden')) return; clearInterval(obs); const p=procPorNumero(x.numero); if(p){ x.processo_id=p.id; await q(sb.from('publicacoes').update({processo_id:p.id}).eq('id',id)); if(x.evento_id) await criarEventoPub(x); render(); gerarAndamentosPub().catch(()=>{}); } },800); };
// Andamento gerado pela publicação: marcado com origem 'pub:<id>' para não duplicar.
// Os registrados antes disso (pelo botão) são reconhecidos pela data e pelo começo do texto.
const textoAndPub = x => (x.tipo_documento||'Intimação')+' publicada no DJEN em '+isoBr(x.data_disp)+'. '+txtPub(x).replace(/\s+/g,' ').slice(0,900);
const soLetras = t => String(t||'').toLowerCase().replace(/<[^>]*>/g,' ').replace(/&[a-z]+;|&#[0-9]+;/g,' ').replace(/[^a-z0-9à-ú]/g,'');
const chaveTextoPub = x => soLetras('publicada no DJEN em '+isoBr(x.data_disp)+'. '+(x.texto||'').replace(/\s+/g,' ').slice(0,300));
function andDaPub(x){
  if(!x?.processo_id) return null;
  const marca='pub:'+x.id, porMarca=(S.andamentos||[]).find(a=>a.origem===marca); if(porMarca) return porMarca;
  // mesmo processo, mesma data e mesmo texto = mesmo andamento (inclusive a mesma intimação publicada duas vezes, uma para cada advogado)
  const trecho=chaveTextoPub(x);
  return (S.andamentos||[]).find(a=>a.processo_id===x.processo_id && a.data===x.data_disp && soLetras(a.descricao).includes(trecho)) || null;
}
window.andDaPub = andDaPub;
window.andamentoDaPub = async (id, nota, silencioso) => { const x=byId(S.publicacoes,id); if(!x?.processo_id) return;
  const ja=andDaPub(x), descricao=juntarNotaPub(nota, textoAndPub(x));
  if(ja){ if(nota && ja.descricao!==descricao){ await q(sb.from('andamentos').update({descricao}).eq('id',ja.id)); ja.descricao=descricao; if(!silencioso) toast('Anotação acrescentada ao andamento do processo.'); }
    else if(!silencioso) toast('Esta publicação já está nos andamentos do processo.'); return ja; }
  const row={processo_id:x.processo_id,data:x.data_disp,tipo:'intimacao',descricao,origem:'pub:'+x.id};
  const d=await q(sb.from('andamentos').insert(row).select()); S.andamentos.unshift(d[0]); if(!silencioso) toast('Andamento registrado no processo.'); if(!silencioso) render(); return d[0]; };
// Toda publicação nova ligada a um processo cadastrado já vira andamento, sem precisar clicar.
// A publicação continua em "novas" até ser tratada (o prazo só vai para a agenda ao tratar).
// Se o andamento automático for excluído, ele não é recriado (lista guardada nas preferências).
let gerandoAndPub=false;
window.gerarAndamentosPub = async () => {
  if(gerandoAndPub || !pode('processos','editar') || !S.andamentos || !S.publicacoes?.length) return 0;
  // andamentos gerados antes da limpeza do HTML: refaz o texto automático (a anotação do usuário fica)
  for(const a of S.andamentos.filter(a=>String(a.origem||'').startsWith('pub:') && /<(html|body|article|header)\b/i.test(a.descricao||''))){
    const x=byId(S.publicacoes,a.origem.slice(4)); if(!x) continue;
    const nota=String(a.descricao).includes(MARCA_PUB)?notaDaDescPub(a.descricao):'', descricao=juntarNotaPub(nota, textoAndPub(x));
    try{ await q(sb.from('andamentos').update({descricao}).eq('id',a.id)); a.descricao=descricao; }catch(e){ break; } }
  const excl=new Set(lerPref('pub_and_excl')||[]);
  const L=S.publicacoes.filter(x=>x.status==='nova' && x.processo_id && byId(S.processos,x.processo_id) && !excl.has(x.id) && !andDaPub(x));
  // publicações repetidas (mesmo processo, data e texto) geram um andamento só
  const vistos=new Set(); for(let i=L.length-1;i>=0;i--){ const k=L[i].processo_id+'|'+L[i].data_disp+'|'+chaveTextoPub(L[i]); if(vistos.has(k)) L.splice(i,1); else vistos.add(k); }
  if(!L.length) return 0; gerandoAndPub=true;
  try{
    for(let i=0;i<L.length;i+=100){ const rows=L.slice(i,i+100).map(x=>({processo_id:x.processo_id,data:x.data_disp,tipo:'intimacao',descricao:textoAndPub(x),origem:'pub:'+x.id}));
      const {data,error}=await sb.from('andamentos').insert(rows).select(); if(error){ console.warn('andamentos automáticos:', error.message); break; } S.andamentos.unshift(...data); }
  } finally { gerandoAndPub=false; }
  if(['p_processo','p_publicacoes','p_painel'].includes(S.view)) render();
  return L.length;
};
window.formOabs = () => { const L=oabsMonitoradas(), N=nomesMonitorados(), LO=oabsOutros(), NO=nomesOutros(), M=S.clientes.filter(c=>c.monitorar_djen).sort((a,b)=>a.nome.localeCompare(b.nome)), MP=S.processos.filter(p=>p.monitorar_djen);
  abrirModal(`<h3>Monitoramento de publicações (DJEN)</h3>
  <p class="muted" style="margin-top:-6px;font-size:13px">A busca roda todo dia às 7h no servidor e também ao abrir o sistema. As publicações das <b>suas</b> OABs e nomes ficam em Minhas publicações: o prazo vai para a agenda quando você trata cada uma. Outros advogados, clientes e processos monitorados só geram alerta.</p>
  <h4 style="margin:6px 0">Minhas (prazo na agenda ao tratar)</h4>
  <div class="fgrid"><label class="f"><span>OABs (uma por linha, número/UF)</span><textarea id="oabT" rows="5" placeholder="161542/MG">${L.map(o=>o.num+'/'+o.uf).join('\n')}</textarea></label>
  <label class="f"><span>Nomes de advogados (um por linha)</span><textarea id="nomT" rows="5" placeholder="MARCOS VINICIUS BARBOSA LIMA">${N.join('\n')}</textarea></label></div>
  <h4 style="margin:6px 0">Outros advogados (só acompanhar, sem prazo na agenda)</h4>
  <div class="fgrid"><label class="f"><span>OABs (número/UF)</span><textarea id="oabO" rows="3">${LO.map(o=>o.num+'/'+o.uf).join('\n')}</textarea></label>
  <label class="f"><span>Nomes</span><textarea id="nomO" rows="3">${NO.join('\n')}</textarea></label></div>
  <div class="card" style="margin:4px 0 10px;font-size:13px"><b>Clientes monitorados (${M.length})</b><br>${M.length?M.map(c=>`<a style="cursor:pointer;text-decoration:underline" onclick="formCliente('${c.id}')">${esc(c.nome)}</a>`).join(' · '):'<span class="muted">Nenhum.</span>'}<div class="muted" style="margin-top:6px"><b style="display:block;margin-top:8px">Processos monitorados (${MP.length})</b>${MP.length?MP.map(p=>`<a style="cursor:pointer;text-decoration:underline" onclick="abrirProcesso('${p.id}')">${esc(p.numero||'sem número')}</a>`).join(' · '):'<span class="muted">Nenhum.</span>'}<div class="muted" style="margin-top:6px">Para incluir ou retirar, marque ou desmarque <b>Monitorar publicações</b> no cadastro do cliente ou do processo.</div></div></div>
  <div class="err" id="oabErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="oabOk">Salvar</button></div>`,{medio:true});
  $('#oabOk').onclick=async()=>{ const linhas=$('#oabT').value.split(/\n+/).map(s=>s.trim()).filter(Boolean); const v=linhas.map(s=>s.toUpperCase().match(/^(\d{3,7})\s*\/\s*([A-Z]{2})$/)); const ruim=linhas.filter((_,i)=>!v[i]);
    const lo=$('#oabO').value.split(/\n+/).map(s=>s.trim()).filter(Boolean), vo=lo.map(s=>s.toUpperCase().match(/^(\d{3,7})\s*\/\s*([A-Z]{2})$/)); ruim.push(...lo.filter((_,i)=>!vo[i]));
    if(ruim.length){ $('#oabErr').textContent='OAB fora do formato número/UF: '+ruim.join(', '); return; }
    await salvarPref('oabs_djen_outros',vo.map(m=>({num:m[1],uf:m[2]}))); await salvarPref('nomes_djen_outros',[...new Set($('#nomO').value.split(/\n+/).map(s=>s.trim().toUpperCase()).filter(Boolean))]);
    const nomes=[...new Set($('#nomT').value.split(/\n+/).map(s=>s.trim().toUpperCase()).filter(Boolean))];
    if(!v.length && !nomes.length){ $('#oabErr').textContent='Informe pelo menos uma OAB ou um nome.'; return; }
    await salvarPref('oabs_djen',v.map(m=>({num:m[1],uf:m[2]}))); await salvarPref('nomes_djen',nomes); modalSujo=false; fecharModal(); toast('Monitoramento salvo.'); render(); };
};
WIDGETS.proc.pub_novas = {t:'Publicações novas', tam:'kpi', ok:()=>pode('agenda','ver'), f:()=>{ const n=S.publicacoes.filter(x=>x.status==='nova').length; return kpiHtml('Publicações novas', n, 'Última busca: '+(isoBr(lerPref('djen_ultima_busca'))||'nunca'), n?'neg':''); }, ir:()=>{ PUBF.status='nova'; S.view='p_publicacoes'; render(); }};
PAINEL_PADRAO.proc.splice(2,0,{id:'pub_novas'});

/* vincular nº de recurso/HC/incidente ao processo de origem */
window.vincularPub = id => {
  const x=byId(S.publicacoes,id); const txt=((x.texto||'')+' '+(x.destinatarios||[]).map(d=>d.nome).join(' ')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const sugest=S.processos.filter(p=>{ const n=nomeCli(p.cliente_id).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); return n && txt.includes(n); });
  const outros=S.processos.filter(p=>!sugest.includes(p)).sort((a,b)=>nomeCli(a.cliente_id).localeCompare(nomeCli(b.cliente_id)));
  const opt=p=>`<option value="${p.id}">${esc(nomeCli(p.cliente_id))} · ${esc(p.numero||'sem número')} · ${esc((p.acao||'').slice(0,40))}</option>`;
  const tipoSug = /habeas/i.test(x.classe||'')?'Habeas Corpus':/agravo/i.test(x.classe||'')?'Agravo de Instrumento':/apela/i.test(x.classe||'')?'Apelação':/embargos/i.test(x.classe||'')?'Embargos':/recurso/i.test(x.classe||'')?'Recurso':(x.classe||'');
  abrirModal(`<h3>Vincular ${esc(x.numero)}</h3>
  <p class="muted" style="margin-top:-6px">O número fica guardado no processo de origem. Daqui em diante, toda publicação com esse número cai direto nele.</p>
  <label class="f"><span>Processo de origem</span><select id="vpP"><option value="">Escolha...</option>${sugest.length?`<optgroup label="Sugeridos (cliente citado na publicação)">${sugest.map(opt).join('')}</optgroup>`:''}<optgroup label="Todos">${outros.map(opt).join('')}</optgroup></select></label>
  <label class="f"><span>O que é este número</span><input id="vpT" value="${esc(tipoSug)}" placeholder="Ex.: Habeas Corpus, Agravo de Instrumento, Apelação"></label>
  <div class="err" id="vpErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="vpOk">Vincular</button></div>`);
  if(sugest.length===1) $('#vpP').value=sugest[0].id;
  $('#vpOk').onclick=async()=>{ const pid=$('#vpP').value; if(!pid){ $('#vpErr').textContent='Escolha o processo.'; return; }
    const p=byId(S.processos,pid), t=$('#vpT').value.trim(), v=mascaraCNJ(x.numero)+(t?' | '+t:'');
    const lista=(p.numeros_vinculados||[]).filter(n=>digNum(n)!==digNum(x.numero)).concat([v]);
    await q(sb.from('processos').update({numeros_vinculados:lista}).eq('id',pid)); p.numeros_vinculados=lista;
    for(const y of S.publicacoes.filter(y=>!y.processo_id && digNum(y.numero)===digNum(x.numero))){ y.processo_id=pid; await q(sb.from('publicacoes').update({processo_id:pid}).eq('id',y.id)); if(y.evento_id) await criarEventoPub(y); }
    fecharModal(); toast('Vinculado ao processo de '+nomeCli(p.cliente_id)+'.'); render(); gerarAndamentosPub().catch(()=>{}); };
};

// menu: número de publicações novas (ainda não tratadas); destaca as que chegaram hoje
window.navBadge = id => { if(id!=='p_publicacoes' || !S.publicacoes) return '';
  const nv=S.publicacoes.filter(x=>x.status==='nova'); if(!nv.length) return '';
  const h=hoje(), dia=x=>{ if(!x.created_at) return ''; const d=new Date(x.created_at); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }, hj=nv.filter(x=>dia(x)===h||x.data_disp===h).length;
  return ` <span title="${nv.length} publicação(ões) nova(s) aguardando tratamento${hj?` · ${hj} chegou(aram) hoje`:''}" style="display:inline-block;min-width:20px;padding:1px 7px;margin-left:6px;border-radius:10px;background:#e5484d;color:#fff;font-size:11.5px;font-weight:700;text-align:center;line-height:17px">${hj&&hj<nv.length?hj+' hoje · '+nv.length:nv.length}</span>`; };
