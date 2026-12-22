/* =====================================================================
   ATOS REALIZADOS · contador das ações feitas por uma pessoa no sistema
   (nada automático entra: busca do DJEN, andamentos gerados pela publicação,
   lançamentos recorrentes, importações).
   Marco zero: clientes e processos cadastrados antes dele são acervo e não contam
   como novos; depois dele, a caixinha "Demanda reprimida" tira o cadastro da conta.
   ===================================================================== */
const MARCO_ZERO = '2027-01-01';
const TIPOS_ATO = {
  proc_distribuido: {t:'Processos distribuídos', d:'Cliente no polo ativo ou jurisdição voluntária, pela data de distribuição', cor:'#b42318'},
  proc_assumido:    {t:'Processos assumidos', d:'Atuação pelo réu, requerido, executado ou terceiro (ou processo já em curso), pela data do cadastro', cor:'#e07b39'},
  cliente_novo:     {t:'Clientes novos', d:'Cadastros que não são demanda reprimida', cor:'#7a4dd8'},
  pub_tratada:      {t:'Publicações tratadas', d:'Com prazo lançado ou só ciência', cor:'#2f6fd6'},
  pub_ignorada:     {t:'Publicações descartadas', d:'Marcadas como ignoradas', cor:'#9aa4b2'},
  evento_concluido: {t:'Prazos e compromissos cumpridos', d:'Concluídos na agenda', cor:'#1a7f37'},
  evento_criado:    {t:'Compromissos agendados', d:'Criados à mão na agenda', cor:'#6aa84f'},
  andamento:        {t:'Andamentos registrados', d:'Lançados à mão no processo', cor:'#5f6670'},
  documento:        {t:'Documentos gerados', d:'Procurações, contratos, substabelecimentos...', cor:'#3949ab'},
  assinatura:       {t:'Enviados para assinatura', d:'Documentos enviados para assinatura eletrônica', cor:'#8e24aa'},
  atendimento:      {t:'Atendimentos', d:'Novos atendimentos registrados', cor:'#0e9aa7'},
  atend_fechado:    {t:'Contratações fechadas', d:'Atendimentos que viraram contrato', cor:'#c79100'},
};
const ORDEM_ATO = Object.keys(TIPOS_ATO);

/* ---------- registro ---------- */
// Grava sem travar a tela: se a migração 58 ainda não foi rodada, o resto do sistema segue normal.
let ATOS_OFF = false;
const nomeAutor = () => S.membro?.nome || (ehDono() ? 'Titular' : (S.user?.email||'Usuário'));
window.registrarAtos = async (lista, unico=false) => {
  lista = (lista||[]).filter(Boolean); if(ATOS_OFF || !lista.length) return;
  const rows = lista.map(o=>({tipo:o.tipo, ref_id:o.ref_id!=null?String(o.ref_id):null, processo_id:o.processo_id||null, cliente_id:o.cliente_id||null,
    descricao:String(o.descricao||'').slice(0,300)||null, data:o.data||new Date().toISOString(), autor_nome:nomeAutor()}));
  try{
    if(unico){ for(const tipo of new Set(rows.map(r=>r.tipo))){ const refs=rows.filter(r=>r.tipo===tipo&&r.ref_id).map(r=>r.ref_id); if(!refs.length) continue;
      await sb.from('atos').delete().eq('tipo',tipo).in('ref_id',refs); if(S.atos) S.atos=S.atos.filter(a=>!(a.tipo===tipo && refs.includes(a.ref_id))); } }
    const r = ehDono() ? await sb.from('atos').insert(rows).select() : await sb.from('atos').insert(rows);
    if(r.error){ if(/atos/.test(r.error.message) && /exist|schema|relation|find/i.test(r.error.message)) ATOS_OFF=true; console.warn('atos:', r.error.message); return; }
    if(S.atos && r.data) S.atos = r.data.concat(S.atos);
  }catch(e){ console.warn('atos:', e); }
};
window.registrarAto = (tipo, o={}) => registrarAtos([{...o, tipo}], !!o.unico);
// desfaz: evento reaberto, publicação de volta para "nova", contratação desfeita
window.desfazerAto = async (tipos, refs) => {
  if(ATOS_OFF) return; tipos=[].concat(tipos); refs=[].concat(refs).filter(Boolean).map(String); if(!refs.length) return;
  try{ const r=await sb.from('atos').delete().in('tipo',tipos).in('ref_id',refs); if(r.error){ console.warn('atos:', r.error.message); return; }
    if(S.atos) S.atos=S.atos.filter(a=>!(tipos.includes(a.tipo) && refs.includes(a.ref_id))); }catch(e){ console.warn('atos:', e); }
};
window.carregarAtos = () => ehDono()
  ? (async()=>{ let out=[], from=0; while(true){ const r=await sb.from('atos').select('*').order('data',{ascending:false}).order('id').range(from,from+999);
      if(r.error){ S.atos=null; return; } out=out.concat(r.data); if(r.data.length<1000) break; from+=1000; } S.atos=out; })()
  : Promise.resolve();

/* ---------- contagem ---------- */
const dLoc = ts => !ts ? '' : String(ts).length===10 ? String(ts) : isoDe(new Date(ts));
const rotProcAto = p => [p.numero, p.acao, nomeCli(p.cliente_id)].filter(Boolean).join(' · ');
// Lista final dos atos: clientes e processos são classificados pelo estado atual do cadastro
// (demanda reprimida, polo do cliente, data de distribuição), então corrigir o cadastro corrige a contagem.
function atosTodos(){
  const out=[], vistos=new Set();
  for(const a of S.atos||[]){
    const d=dLoc(a.data), base={id:a.id, data:d, autor:a.autor_nome||'—', descricao:a.descricao||'', processo_id:a.processo_id, cliente_id:a.cliente_id};
    if(a.tipo==='processo'){
      const p=byId(S.processos,a.ref_id); if(!p || vistos.has('p'+p.id)) continue; vistos.add('p'+p.id);
      if(p.demanda_reprimida || dLoc(p.created_at||a.data)<MARCO_ZERO) continue;
      const vol=p.jurisdicao==='voluntaria', lado=partesDe(p).lado;
      if((vol || lado==='ativo') && (!p.distribuicao || p.distribuicao>=MARCO_ZERO)) out.push({...base, tipo:'proc_distribuido', data:p.distribuicao||d, descricao:rotProcAto(p), processo_id:p.id});
      else out.push({...base, tipo:'proc_assumido', descricao:rotProcAto(p), processo_id:p.id});
      continue;
    }
    if(a.tipo==='cliente'){
      const c=byId(S.clientes,a.ref_id); if(!c || vistos.has('c'+c.id)) continue; vistos.add('c'+c.id);
      if(c.demanda_reprimida || dLoc(c.created_at||a.data)<MARCO_ZERO) continue;
      out.push({...base, tipo:'cliente_novo', descricao:c.nome, cliente_id:c.id}); continue;
    }
    if(TIPOS_ATO[a.tipo]) out.push({...base, tipo:a.tipo});
  }
  return out;
}

/* ---------- tela ---------- */
const AF = {per:'mes', de:'', ate:'', autor:'', agr:'auto'};
const fimMesA = m => addDias(addMeses(m+'-01',1),-1);
function periodoAtos(){
  const h=hoje(), m=h.slice(0,7), y=h.slice(0,4);
  switch(AF.per){
    case 'mesant': { const p=ym(addMeses(m+'-01',-1)); return [p+'-01', fimMesA(p)]; }
    case 'tri': { const q=Math.floor((+h.slice(5,7)-1)/3)*3+1, i=y+'-'+String(q).padStart(2,'0'); return [i+'-01', fimMesA(ym(addMeses(i+'-01',2)))]; }
    case 'ano': return [y+'-01-01', y+'-12-31'];
    case '12m': return [addMeses(m+'-01',-11), fimMesA(m)];
    case 'marco': return [MARCO_ZERO, h>MARCO_ZERO?h:MARCO_ZERO];
    case 'custom': return [AF.de||m+'-01', AF.ate||h];
    default: return [m+'-01', fimMesA(m)];
  }
}
const diasEntreA = (a,b) => Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const segundaDe = d => { const x=new Date(d+'T12:00'), w=(x.getDay()+6)%7; return addDias(d,-w); };
function chavesAtos(de, ate, agr){
  const k=[]; if(agr==='mes'){ let m=de.slice(0,7); while(m<=ate.slice(0,7)){ k.push(m); m=ym(addMeses(m+'-01',1)); } }
  else if(agr==='semana'){ let s=segundaDe(de); while(s<=ate){ k.push(s); s=addDias(s,7); } }
  else { let d=de; while(d<=ate){ k.push(d); d=addDias(d,1); } }
  return k;
}
const chaveAto = (d, agr) => agr==='mes' ? d.slice(0,7) : agr==='semana' ? segundaDe(d) : d;
const rotChave = (k, agr) => agr==='mes' ? MESES[+k.slice(5)-1].slice(0,3)+'/'+k.slice(2,4) : agr==='semana' ? 'sem. '+fdata(k).slice(0,5) : fdata(k).slice(0,5);

function dadosAtos(){
  const [de,ate]=periodoAtos(), n=diasEntreA(de,ate)+1;
  const agr = AF.agr!=='auto' ? AF.agr : n<=31 ? 'dia' : n<=92 ? 'semana' : 'mes';
  const todos=atosTodos().filter(a=>!AF.autor || a.autor===AF.autor);
  const L=todos.filter(a=>a.data>=de && a.data<=ate).sort((a,b)=>b.data.localeCompare(a.data));
  const pde=addDias(de,-n), pate=addDias(de,-1), ant=todos.filter(a=>a.data>=pde && a.data<=pate);
  const cont=arr=>{ const o={}; arr.forEach(a=>o[a.tipo]=(o[a.tipo]||0)+1); return o; };
  return {de, ate, agr, L, ant, porTipo:cont(L), porTipoAnt:cont(ant), chaves:chavesAtos(de,ate,agr)};
}
const varPct = (a, b) => !b ? (a?'novo':'') : ((a-b)/b*100);
const txtVar = (a, b) => { const v=varPct(a,b); if(v==='') return ''; if(v==='novo') return '<span class="pos">novo no período</span>';
  return `<span class="${v>=0?'pos':'neg'}">${v>=0?'▲':'▼'} ${Math.abs(v).toFixed(0)}%</span> <span class="muted">vs. ${b} no período anterior</span>`; };

VIEWS.p_atos = () => {
  destruirGraficos();
  if(S.atos===null || S.atos===undefined) return $('#view').innerHTML = `<div class="card"><h3>Atos realizados</h3><p>Para começar a contar os atos, rode a <b>migração 58</b> no Supabase (SQL Editor) e recarregue a página.</p></div>`;
  const D=dadosAtos(), autores=[...new Set((S.atos||[]).map(a=>a.autor_nome||'—'))].sort();
  const tiposVis=ORDEM_ATO.filter(t=>D.porTipo[t]||D.porTipoAnt[t]);
  const total=D.L.length, totalAnt=D.ant.length;
  const sel=(id,ops,v,on)=>`<select id="${id}" onchange="${on}">${ops.map(([k,t])=>`<option value="${k}" ${v===k?'selected':''}>${t}</option>`).join('')}</select>`;
  const porChave={}; D.L.forEach(a=>{ const k=chaveAto(a.data,D.agr); (porChave[k]=porChave[k]||{})[a.tipo]=(porChave[k][a.tipo]||0)+1; });
  const porAutor={}; D.L.forEach(a=>{ const o=porAutor[a.autor]=porAutor[a.autor]||{}; o[a.tipo]=(o[a.tipo]||0)+1; o._t=(o._t||0)+1; });
  const antes = hoje()<MARCO_ZERO;
  $('#view').innerHTML = `
  ${antes?`<div class="card" style="margin-bottom:12px;font-size:13px;background:#f4f7fc">O <b>marco zero</b> é <b>${fdata(MARCO_ZERO)}</b>: clientes e processos cadastrados antes dele são acervo e não contam como novos. Os demais atos já estão sendo registrados.</div>`:''}
  <div class="card no-print" style="margin-bottom:12px"><div class="filters" style="margin:0;align-items:end">
    <label class="f" style="margin:0"><span>Período</span>${sel('afPer',[['mes','Este mês'],['mesant','Mês anterior'],['tri','Este trimestre'],['ano','Este ano'],['12m','Últimos 12 meses'],['marco','Desde o marco zero'],['custom','Personalizado']],AF.per,"AF.per=this.value;render()")}</label>
    ${AF.per==='custom'?`<label class="f" style="margin:0"><span>De</span><input type="date" value="${AF.de||D.de}" onchange="AF.de=this.value;render()"></label><label class="f" style="margin:0"><span>Até</span><input type="date" value="${AF.ate||D.ate}" onchange="AF.ate=this.value;render()"></label>`:''}
    <label class="f" style="margin:0"><span>Agrupar por</span>${sel('afAgr',[['auto','Automático'],['dia','Dia'],['semana','Semana'],['mes','Mês']],AF.agr,"AF.agr=this.value;render()")}</label>
    ${autores.length>1?`<label class="f" style="margin:0"><span>Quem fez</span>${sel('afAut',[['','Todos'],...autores.map(a=>[a,a])],AF.autor,"AF.autor=this.value;render()")}</label>`:''}
    <span class="grow"></span><button class="btn" onclick="exportarAtos()">Exportar Excel</button><button class="btn" onclick="window.print()">PDF / imprimir</button>
  </div></div>
  <div class="row" style="gap:12px;flex-wrap:wrap;margin-bottom:12px;align-items:stretch">
    <div class="card kpi" style="min-width:220px"><div class="lbl">Atos realizados</div><div class="val">${total}</div><div class="sub">${fdata(D.de)} a ${fdata(D.ate)}<br>${txtVar(total,totalAnt)}</div></div>
    ${ORDEM_ATO.map(t=>`<div class="card kpi" style="min-width:170px;flex:1;border-top:3px solid ${TIPOS_ATO[t].cor}" title="${esc(TIPOS_ATO[t].d)}"><div class="lbl">${TIPOS_ATO[t].t}</div><div class="val" style="font-size:22px">${D.porTipo[t]||0}</div><div class="sub" style="font-size:11.5px">${txtVar(D.porTipo[t]||0,D.porTipoAnt[t]||0)||'&nbsp;'}</div></div>`).join('')}
  </div>
  <div class="card" style="margin-bottom:12px"><h3>Evolução</h3>${total?'<div class="chart-box" style="height:300px"><canvas id="chAtos"></canvas></div>':'<div class="empty">Nenhum ato no período.</div>'}</div>
  ${total?`<div class="card" style="margin-bottom:12px;overflow:auto"><h3>Por ${D.agr==='mes'?'mês':D.agr==='semana'?'semana':'dia'}</h3><table><thead><tr><th>${D.agr==='mes'?'Mês':D.agr==='semana'?'Semana':'Dia'}</th>${tiposVis.map(t=>`<th class="num">${TIPOS_ATO[t].t}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
    ${D.chaves.filter(k=>porChave[k]||D.agr!=='dia').map(k=>{ const o=porChave[k]||{}, s=tiposVis.reduce((a,t)=>a+(o[t]||0),0); return `<tr><td>${rotChave(k,D.agr)}</td>${tiposVis.map(t=>`<td class="num">${o[t]||''}</td>`).join('')}<td class="num"><b>${s||''}</b></td></tr>`; }).join('')}
    <tr style="border-top:2px solid var(--line)"><td><b>Total</b></td>${tiposVis.map(t=>`<td class="num"><b>${D.porTipo[t]||0}</b></td>`).join('')}<td class="num"><b>${total}</b></td></tr></tbody></table></div>`:''}
  ${Object.keys(porAutor).length>1?`<div class="card" style="margin-bottom:12px;overflow:auto"><h3>Por quem fez</h3><table><thead><tr><th>Usuário</th>${tiposVis.map(t=>`<th class="num">${TIPOS_ATO[t].t}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
    ${Object.entries(porAutor).sort((a,b)=>b[1]._t-a[1]._t).map(([n,o])=>`<tr><td>${esc(n)}</td>${tiposVis.map(t=>`<td class="num">${o[t]||''}</td>`).join('')}<td class="num"><b>${o._t}</b></td></tr>`).join('')}</tbody></table></div>`:''}
  ${total?`<div class="card"><details><summary style="cursor:pointer"><b>Lista dos atos (${total})</b></summary><div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Data</th><th>Ato</th><th>Descrição</th><th>Cliente</th><th>Quem fez</th></tr></thead><tbody>
    ${D.L.slice(0,1000).map(a=>{ const p=byId(S.processos,a.processo_id), cli=a.cliente_id||p?.cliente_id; return `<tr${p?` style="cursor:pointer" onclick="abrirProcesso('${p.id}')"`:''}><td>${fdata(a.data)}</td><td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${TIPOS_ATO[a.tipo].cor};margin-right:6px"></span>${TIPOS_ATO[a.tipo].t}</td><td>${esc(a.descricao)}</td><td>${cli?esc(nomeCli(cli)):''}</td><td>${esc(a.autor)}</td></tr>`; }).join('')}
    </tbody></table>${total>1000?'<div class="muted" style="font-size:12.5px">Mostrando os 1.000 mais recentes. A exportação traz todos.</div>':''}</div></details></div>`:''}
  <p class="muted" style="font-size:12.5px;margin-top:10px">Conta só o que foi feito por uma pessoa no sistema. Processo distribuído: cliente no polo ativo (ou jurisdição voluntária), pela data de distribuição. Processo assumido: atuação pelo réu ou terceiro, ou processo já em curso, pela data do cadastro. Cadastros antes de ${fdata(MARCO_ZERO)} ou marcados como <b>demanda reprimida</b> não contam como novos.</p>`;
  const el=$('#chAtos');
  if(el && window.Chart) graficos.push(new Chart(el,{type:'bar',data:{labels:D.chaves.map(k=>rotChave(k,D.agr)),
    datasets:tiposVis.filter(t=>D.porTipo[t]).map(t=>({label:TIPOS_ATO[t].t, backgroundColor:TIPOS_ATO[t].cor, data:D.chaves.map(k=>porChave[k]?.[t]||0), stack:'a'}))},
    options:{responsive:true,maintainAspectRatio:false,scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true,ticks:{precision:0}}},plugins:{legend:{position:'bottom'}}}}));
};
window.exportarAtos = () => {
  const D=dadosAtos(); if(!D.L.length){ toast('Nenhum ato no período.'); return; }
  const wb=XLSX.utils.book_new(), tv=ORDEM_ATO.filter(t=>D.porTipo[t]);
  const porChave={}; D.L.forEach(a=>{ const k=chaveAto(a.data,D.agr); (porChave[k]=porChave[k]||{})[a.tipo]=(porChave[k][a.tipo]||0)+1; });
  const res=D.chaves.map(k=>{ const o=porChave[k]||{}, r={Período:rotChave(k,D.agr)}; tv.forEach(t=>r[TIPOS_ATO[t].t]=o[t]||0); r.Total=tv.reduce((s,t)=>s+(o[t]||0),0); return r; });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(res), 'Resumo');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(D.L.map(a=>{ const p=byId(S.processos,a.processo_id), cli=a.cliente_id||p?.cliente_id;
    return {Data:fdata(a.data), Ato:TIPOS_ATO[a.tipo].t, Descrição:a.descricao, Cliente:cli?nomeCli(cli):'', Processo:p?.numero||'', 'Quem fez':a.autor}; })), 'Atos');
  XLSX.writeFile(wb, `atos_${D.de}_a_${D.ate}.xlsx`);
};
