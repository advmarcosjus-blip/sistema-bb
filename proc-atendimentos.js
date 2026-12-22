/* =====================================================================
   ATENDIMENTOS (CRM)
   Quem procurou o escritório, por onde chegou, em que etapa está e se
   fechou contrato. Mostra a taxa de conversão por origem e por área.
   ===================================================================== */
const ETAPAS_AT = {novo:'Novo contato', atendido:'Consulta feita', proposta:'Proposta enviada', fechou:'Fechou contrato', perdido:'Não fechou'};
const ETAPA_COR = {novo:'neu', atendido:'mon', proposta:'wait', fechou:'ok', perdido:'late'};
const ORIGENS_AT = ['Indicação de cliente','Indicação de parceiro','Instagram','Google','Site','WhatsApp','Cliente antigo','Passou no escritório','Outro'];
const AREAS_AT = ['Previdenciário','Trabalhista','Família','Cível','Consumidor','Criminal','Imobiliário','Tributário','Empresarial','Outro'];
const MOTIVOS_AT = ['Achou caro','Escolheu outro advogado','Desistiu','Caso sem viabilidade','Não respondeu mais','Outro'];
const AT = {per:'12m', aba:'aberto', busca:'', origem:'', area:''};
// telefone: formata enquanto digita — (38) 99999-0000 ou (38) 3222-0000
function telVivo(v){ const d=v.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'').slice(0,11);
  if(d.length<=2) return d.length?'('+d:''; if(d.length<=6) return `(${d.slice(0,2)}) ${d.slice(2)}`;
  if(d.length<=10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`; return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`; }
const zapAt = t => { const d=String(t||'').replace(/\D/g,''); return d.length>=10&&d.length<=11 ? 'https://wa.me/55'+d : ''; };
// tempo de atendimento: do primeiro contato até fechar/desistir (ou até hoje, se ainda em aberto)
const agoraHM = () => { const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
const hm = t => t ? String(t).slice(0,5) : '';
// minutos entre o primeiro contato e o fechamento (ou agora, se em aberto). exato=false quando falta o horário (registros antigos)
function tempoAt(a){
  const aberto=abertoAt(a), fimD=aberto?hoje():a.fechado_em; if(!a.data||!fimD) return null;
  const exato=!!a.hora && (aberto || !!a.fechado_hora);
  const ini=new Date(a.data+'T'+(exato?hm(a.hora):'12:00')), fim=aberto&&exato?new Date():new Date(fimD+'T'+(exato?hm(a.fechado_hora):'12:00'));
  return {min:Math.max(0,Math.round((fim-ini)/60000)), exato};
}
function durTxt(t){
  if(!t) return ''; const m=t.min, d=Math.floor(m/1440), h=Math.floor((m%1440)/60), mi=m%60;
  if(!t.exato){ const dd=Math.round(m/1440); return dd===0?'no mesmo dia':dd===1?'1 dia':dd<60?dd+' dias':`${dd} dias (≈ ${String(Math.round(dd/30.4*10)/10).replace('.',',')} meses)`; }
  if(m<1) return 'menos de 1 min'; if(m<60) return mi+' min';
  if(d<1) return h+' h'+(mi?' '+mi+' min':'');
  if(d<7) return (d===1?'1 dia':d+' dias')+(h?' e '+h+' h':'');
  return d<60 ? d+' dias' : `${d} dias (≈ ${String(Math.round(d/30.4*10)/10).replace('.',',')} meses)`;
}
function pillTempo(a){ const t=tempoAt(a); if(!t) return ''; const d=t.min/1440;
  if(abertoAt(a)) return ` <span class="pill ${d>30?'late':d>14?'wait':'neu'}" title="Tempo desde o primeiro contato">⏱ ${!t.exato&&t.min<1440?'desde hoje':'há '+durTxt(t)}</span>`;
  const txt=durTxt(t); return ` <span class="pill neu" title="Tempo do primeiro contato até ${a.etapa==='fechou'?'fechar':'desistir'}">⏱ ${a.etapa==='fechou'?'fechou':'encerrou'} ${txt==='no mesmo dia'?txt:'em '+txt}</span>`; }
const mediaTempo = L => { const v=L.map(tempoAt).filter(Boolean); if(!v.length) return null; return {min:Math.round(v.reduce((s,t)=>s+t.min,0)/v.length), exato:v.every(t=>t.exato)}; };
const painelAt = () => lsGet('fbb_at_painel','1')!=='0';
const abertoAt = a => !['fechou','perdido'].includes(a.etapa);
// honorários: fixo (pró-labore), êxito (percentual sobre o proveito) ou misto (os dois)
const TIPOS_HON = {fixo:'Fixo (pró-labore)', exito:'Só êxito', misto:'Misto (pró-labore + êxito)'};
const tipoHon = a => a.tipo_honorario || 'fixo';
const temFixo = a => tipoHon(a)!=='exito', temExito = a => tipoHon(a)!=='fixo';
const fixoAt = a => temFixo(a) ? Number(a.etapa==='fechou' ? (a.valor_fechado ?? a.valor_proposto) : a.valor_proposto)||0 : 0;
const exitoEstAt = a => temExito(a) ? Number(a.exito_estimado)||0 : 0;
const pctTxt = v => String(Number(v)).replace('.',',')+'%';
function honTxt(a){
  const f=fixoAt(a), p=temExito(a)&&a.exito_pct?pctTxt(a.exito_pct)+' de êxito':(temExito(a)?'êxito':''), e=exitoEstAt(a);
  const partes=[f?brl(f):'', p].filter(Boolean); if(!partes.length) return '';
  return partes.join(' + ')+(e?` <span class="muted" style="font-weight:400;font-size:12px">(êxito ≈ ${brl(e)})</span>`:'');
}
// campos de honorários (usados no cadastro e no "Fechou")
function camposHon(a, fechou){
  const t=tipoHon(a), vf=fechou ? (a.valor_fechado ?? a.valor_proposto ?? '') : (a.valor_proposto ?? '');
  return `<div class="grid ${fechou?'g2':'g4'}" style="gap:0 14px">
    <label class="f"><span>Tipo de honorários</span><select id="hTipo">${Object.entries(TIPOS_HON).map(([k,v])=>`<option value="${k}" ${t===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="f" id="wHFix"><span>${fechou?'Pró-labore fechado':'Pró-labore proposto'} (R$)</span><input id="hFix" type="number" step="0.01" min="0" value="${vf}"></label>
    <label class="f" id="wHPct"><span>Percentual de êxito (%)</span><input id="hPct" type="number" step="0.5" min="0" max="100" value="${a.exito_pct??''}" placeholder="Ex.: 30"></label>
    <label class="f" id="wHEst"><span>Êxito estimado (R$)</span><input id="hEst" type="number" step="0.01" min="0" value="${a.exito_estimado??''}" placeholder="Quanto deve render, se ganhar"></label>
  </div>`;
}
function ligaHon(){ const aj=()=>{ const t=$('#hTipo').value; $('#wHFix').style.display=t==='exito'?'none':''; $('#wHPct').style.display=$('#wHEst').style.display=t==='fixo'?'none':''; }; $('#hTipo').onchange=aj; aj(); }
function lerHon(fechou){
  const n=x=>$(x).value===''?null:Number($(x).value), t=$('#hTipo').value, row={tipo_honorario:t, exito_pct:t==='fixo'?null:n('#hPct'), exito_estimado:t==='fixo'?null:n('#hEst')};
  if(fechou) row.valor_fechado=t==='exito'?null:n('#hFix'); else row.valor_proposto=t==='exito'?null:n('#hFix');
  return row;
}

window.carregarAtendimentos = () => pode('clientes','ver')
  ? sb.from('atendimentos').select('*').order('data',{ascending:false}).then(r=>{ S.atendimentos = r.error ? null : r.data; })
  : Promise.resolve();

function inicioPerAt(){
  const h=hoje(), [y,m]=h.split('-');
  return {mes:`${y}-${m}-01`, '3m':addMeses(`${y}-${m}-01`,-2), '6m':addMeses(`${y}-${m}-01`,-5), '12m':addMeses(`${y}-${m}-01`,-11), ano:`${y}-01-01`, tudo:'0000-00-00'}[AT.per] || '0000-00-00';
}
const pctAt = (a,b) => b ? Math.round(a*1000/b)/10 : 0;
const fmtPct = v => String(v).replace('.',',')+'%';

/* tabela de conversão agrupada por um campo (origem ou área) */
function tabelaConvAt(L, campo, titulo){
  const g={}; L.forEach(a=>{ const k=a[campo]||'Não informado'; (g[k]=g[k]||[]).push(a); });
  const linhas=Object.entries(g).map(([k,v])=>({k, n:v.length, f:v.filter(a=>a.etapa==='fechou').length, val:v.filter(a=>a.etapa==='fechou').reduce((s,a)=>s+fixoAt(a),0), ex:v.filter(a=>a.etapa==='fechou'&&temExito(a)).length}))
    .sort((a,b)=>b.n-a.n || b.f-a.f);
  const fin=verFin();
  return `<div class="card"><h3>${titulo}</h3>${linhas.length?`<table><thead><tr><th>${campo==='origem'?'Origem':'Área'}</th><th class="num">Atendimentos</th><th class="num">Fecharam</th><th class="num">Conversão</th>${fin?'<th class="num">Honorários</th>':''}</tr></thead><tbody>
    ${linhas.map(l=>{ const p=pctAt(l.f,l.n); return `<tr><td>${esc(l.k)}</td><td class="num">${l.n}</td><td class="num">${l.f}</td>
      <td class="num"><span style="display:inline-flex;align-items:center;gap:8px"><span style="display:inline-block;width:60px;height:6px;border-radius:3px;background:var(--line);overflow:hidden"><span style="display:block;height:100%;width:${p}%;background:var(--ok)"></span></span><b>${fmtPct(p)}</b></span></td>
      ${fin?`<td class="num" style="white-space:nowrap">${l.val?brl(l.val):(l.ex?'':'—')}${l.ex?`${l.val?'<br>':''}<span class="muted" style="font-size:12px">+ ${l.ex} com êxito</span>`:''}</td>`:''}</tr>`; }).join('')}
  </tbody></table>`:'<div class="empty">Sem atendimentos no período.</div>'}</div>`;
}

VIEWS.p_atendimentos = () => {
  if(S.atendimentos===null){
    $('#view').innerHTML=`<div class="card"><h3>Atendimentos ainda não ativados</h3><p>Para usar esta aba, rode uma vez no Supabase (SQL Editor) o arquivo <b>migracao_50_atendimentos.sql</b> e depois atualize a página.</p></div>`; return;
  }
  const T=S.atendimentos||[], ini=inicioPerAt(), fin=verFin(), h=hoje();
  const P=T.filter(a=>a.data>=ini);
  const fech=P.filter(a=>a.etapa==='fechou'), perd=P.filter(a=>a.etapa==='perdido'), abertos=P.filter(abertoAt);
  const valF=fech.reduce((s,a)=>s+fixoAt(a),0), comFixo=fech.filter(a=>temFixo(a)&&fixoAt(a)), comEx=fech.filter(temExito), estEx=comEx.reduce((s,a)=>s+exitoEstAt(a),0);
  const conv=pctAt(fech.length,P.length), convDec=pctAt(fech.length,fech.length+perd.length);
  // funil: quantos chegaram a cada etapa (quem fechou passou por todas; quem não fechou conta até onde a etapa anterior foi registrada)
  const ord=['novo','atendido','proposta','fechou'], nivel=a=>a.etapa==='perdido' ? ord.indexOf(a.etapa_ant||'novo') : ord.indexOf(a.etapa);
  const funil=ord.map((k,i)=>[k,P.filter(a=>nivel(a)>=i).length]);
  const motivos={}; perd.forEach(a=>{ const k=a.motivo_perda||'Não informado'; motivos[k]=(motivos[k]||0)+1; });
  const retornos=T.filter(a=>abertoAt(a) && a.retorno).sort((a,b)=>a.retorno.localeCompare(b.retorno));
  const origens=[...new Set(T.map(a=>a.origem).filter(Boolean))].sort(), areas=[...new Set(T.map(a=>a.area).filter(Boolean))].sort();
  const sel=(id,opts,v)=>`<select id="${id}">${opts.map(([k,t])=>`<option value="${esc(k)}" ${String(v)===String(k)?'selected':''}>${esc(t)}</option>`).join('')}</select>`;

  $('#view').innerHTML = `<div class="filters">
    ${sel('atPer',[['mes','Este mês'],['3m','Últimos 3 meses'],['6m','Últimos 6 meses'],['12m','Últimos 12 meses'],['ano','Este ano'],['tudo','Desde o início']],AT.per)}
    <span class="muted" style="font-size:12.5px">contados pela data do primeiro contato</span>
    <span class="grow"></span><button class="btn sm" onclick="lsSet('fbb_at_painel',painelAt()?'0':'1');VIEWS.p_atendimentos()">${painelAt()?'▴ Esconder painel':'▾ Mostrar painel'}</button></div>
  ${!painelAt()?`<div class="card" style="margin-bottom:14px;padding:10px 18px;font-size:13.5px"><b>${P.length}</b> atendimento(s) · <b>${fech.length}</b> fecharam · conversão <b class="${conv?'pos':''}">${fmtPct(conv)}</b>${fin&&valF?` · ${brl(valF)} de pró-labore`:''}${(()=>{ const at=retornos.filter(a=>a.retorno<h).length, hj=retornos.filter(a=>a.retorno===h).length, px=retornos.length-at-hj;
      if(!retornos.length) return ' · <span class="muted">nenhum retorno marcado</span>';
      return ' · retornos: '+[at?`<span class="neg"><b>${at}</b> atrasado(s)</span>`:'', hj?`<b style="color:var(--warn)">${hj}</b> <span style="color:var(--warn)">para hoje</span>`:'', px?`<b>${px}</b> próximo(s)`:''].filter(Boolean).join(', '); })()}</div>`:`
  <div class="grid g4" style="margin-bottom:14px">
    <div class="card kpi">${kpiHtml('Atendimentos',P.length,`${abertos.length} em aberto`+(abertos.length?`<br>em aberto há ${durTxt(mediaTempo(abertos))}, em média`:''))}</div>
    <div class="card kpi">${kpiHtml('Fecharam contrato',fech.length,`${perd.length} não fecharam`+(mediaTempo(fech)?`<br>tempo médio para fechar: <b>${durTxt(mediaTempo(fech))}</b>`:''),fech.length?'pos':'')}</div>
    <div class="card kpi">${kpiHtml('Taxa de conversão',fmtPct(conv),`${fech.length} de ${P.length} atendimentos`+(perd.length?` · ${fmtPct(convDec)} dos já decididos`:''),conv?'pos':'')}</div>
    <div class="card kpi">${fin?kpiHtml('Honorários fechados',brl(valF),!fech.length?'nenhum contrato no período':[comFixo.length?'pró-labore · ticket médio '+brl(valF/comFixo.length):'', comEx.length?`+ ${comEx.length} contrato(s) com êxito${estEx?' (≈ '+brl(estEx)+' estimado)':''}`:''].filter(Boolean).join('<br>')):kpiHtml('Em aberto',abertos.length,'aguardando decisão')}</div>
  </div>
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card"><h3>Funil</h3>${funil.map(([k,n],i)=>{ const w=P.length?Math.max(4,n*100/P.length):0; return `<div style="margin:0 0 10px"><div class="row" style="font-size:13px"><span class="grow">${ETAPAS_AT[k]}</span><b>${n}</b>${i?`<span class="muted" style="font-size:12px;width:52px;text-align:right">${fmtPct(pctAt(n,funil[i-1][1]))}</span>`:'<span style="width:52px"></span>'}</div>
      <div style="height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:4px"><div style="height:100%;width:${w}%;background:${k==='fechou'?'var(--ok)':'#2f6fe0'}"></div></div></div>`; }).join('')}
      <div class="muted" style="font-size:12px">A porcentagem à direita é quantos passaram da etapa anterior para esta.</div></div>
    <div class="card"><h3>Por que não fecharam</h3>${Object.keys(motivos).length?Object.entries(motivos).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div class="list-item"><span class="grow">${esc(k)}</span><b>${n}</b><span class="muted" style="font-size:12px;width:46px;text-align:right">${fmtPct(pctAt(n,perd.length))}</span></div>`).join(''):'<div class="empty">Nenhum atendimento perdido no período.</div>'}</div>
    <div class="card"><h3 class="${retornos.some(a=>a.retorno<=h)?'neg':''}">Retornos</h3>${retornos.length?retornos.slice(0,8).map(a=>`<div class="list-item" style="cursor:pointer" onclick="formAtendimento('${a.id}')"><span class="grow"><b>${esc(a.nome)}</b><br><span class="muted" style="font-size:12px">${esc(ETAPAS_AT[a.etapa]||'')}${a.telefone?' · '+esc(a.telefone):''}</span></span><span class="pill ${a.retorno<h?'late':a.retorno===h?'wait':'neu'}" title="${a.retorno<h?'Atrasado':''}">${a.retorno===h?'Hoje':(a.retorno<h?'⚠ ':'')+fdata(a.retorno)}</span></div>`).join('')+(retornos.length>8?`<div class="muted" style="font-size:12px;padding-top:6px">+ ${retornos.length-8}</div>`:''):'<div class="empty">Nenhum retorno marcado.<br><span style="font-size:12px">Abra um atendimento e preencha "Retorno (próximo contato)".</span></div>'}</div>
  </div>
  <div class="grid g2" style="margin-bottom:14px">${tabelaConvAt(P,'origem','Conversão por origem')}${tabelaConvAt(P,'area','Conversão por área')}</div>`}
  <div class="card">
    <div class="filters" style="margin-bottom:10px">
      <div class="seg">${[['aberto','Em aberto'],['fechou','Fecharam'],['perdido','Não fecharam'],['todos','Todos']].map(([k,t])=>`<button class="${AT.aba===k?'on':''}" onclick="AT.aba='${k}';VIEWS.p_atendimentos()">${t}</button>`).join('')}</div>
      <input id="atB" placeholder="Buscar nome, telefone, assunto..." value="${esc(AT.busca)}" style="min-width:240px">
      ${sel('atO',[['','Todas as origens']].concat(origens.map(o=>[o,o])),AT.origem)}
      ${sel('atA',[['','Todas as áreas']].concat(areas.map(o=>[o,o])),AT.area)}
      <span class="grow"></span><span class="muted" id="atN"></span>
    </div>
    <div id="atLista"></div>
  </div>`;
  const pintar=()=>{
    let L=T.filter(a=>AT.aba==='todos' ? a.data>=ini : AT.aba==='aberto' ? abertoAt(a) : (a.etapa===AT.aba && a.data>=ini));
    if(AT.origem) L=L.filter(a=>a.origem===AT.origem); if(AT.area) L=L.filter(a=>a.area===AT.area);
    if(AT.busca) L=L.filter(a=>buscaOk([a.nome,a.telefone,a.email,a.assunto,a.origem,a.area,a.obs].join(' '),AT.busca));
    $('#atN').textContent=L.length+' atendimento(s)'+(AT.aba==='aberto'?' (todos os períodos)':'');
    $('#atLista').innerHTML = L.map(a=>{ const prox={novo:'atendido',atendido:'proposta'}[a.etapa], valor=honTxt(a);
      const cli=a.cliente_id?byId(S.clientes,a.cliente_id):null;
      return `<div class="list-item"><span class="pill ${ETAPA_COR[a.etapa]||'neu'}" style="min-width:108px;text-align:center">${ETAPAS_AT[a.etapa]||a.etapa}</span>
        <span class="grow" style="cursor:pointer;min-width:0" onclick="formAtendimento('${a.id}')"><b>${esc(a.nome)}</b>${a.area?` <span class="pill neu">${esc(a.area)}</span>`:''}${cli?` <span class="pill ok" title="Cadastrado como cliente">✔ cliente</span>`:''}${pillTempo(a)}<br>
          <span class="muted" style="font-size:12.5px">${fdata(a.data)}${a.hora?' '+hm(a.hora):''}${a.origem?' · '+esc(a.origem):''}${a.telefone?' · '+(zapAt(a.telefone)?`<a href="${zapAt(a.telefone)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Abrir conversa no WhatsApp" style="color:#128c7e">${esc(a.telefone)}</a>`:esc(a.telefone)):''}${a.assunto?' · '+esc(a.assunto):''}${a.etapa==='perdido'&&a.motivo_perda?' · '+esc(a.motivo_perda):''}${abertoAt(a)&&a.retorno?` · retorno ${fdata(a.retorno)}`:''}</span></span>
        ${fin&&valor?`<b style="white-space:nowrap">${valor}</b>`:''}
        ${pode('clientes','editar')&&abertoAt(a)?`${prox?`<button class="btn sm" onclick="etapaAt('${a.id}','${prox}')" title="Avançar para: ${ETAPAS_AT[prox]}">→ ${ETAPAS_AT[prox]}</button>`:''}<button class="btn sm" style="color:var(--ok)" onclick="fecharAt('${a.id}')">Fechou</button><button class="btn sm" onclick="perderAt('${a.id}')">Não fechou</button>`:''}
        ${pode('clientes','editar')&&a.etapa==='fechou'&&!cli?`<button class="btn sm" onclick="cadastrarCliAt('${a.id}')">Cadastrar cliente</button>`:''}
      </div>`; }).join('') || '<div class="empty">Nenhum atendimento aqui.</div>';
  };
  $('#atPer').onchange=e=>{ AT.per=e.target.value; VIEWS.p_atendimentos(); };
  $('#atO').onchange=e=>{ AT.origem=e.target.value; pintar(); };
  $('#atA').onchange=e=>{ AT.area=e.target.value; pintar(); };
  $('#atB').oninput=e=>{ AT.busca=e.target.value; pintar(); };
  pintar();
};

async function salvarAt(id, row){
  const a=byId(S.atendimentos,id);
  if(row.etapa && row.etapa!==a.etapa){
    if(['fechou','perdido'].includes(row.etapa)){ if(!row.fechado_em){ row.fechado_em=hoje(); row.fechado_hora=agoraHM(); } }
    else { row.fechado_em=null; row.fechado_hora=null; }
  }
  const antes=a.etapa;
  await q(sb.from('atendimentos').update(row).eq('id',id)); Object.assign(a,row);
  if(row.etapa && row.etapa!==antes){ if(row.etapa==='fechou') registrarAto('atend_fechado',{unico:true, ref_id:id, cliente_id:a.cliente_id, descricao:a.nome+(a.assunto?' · '+a.assunto:'')}); else if(antes==='fechou') desfazerAto('atend_fechado', id); }
}
window.etapaAt = async (id, etapa) => { await salvarAt(id,{etapa}); toast('Etapa: '+ETAPAS_AT[etapa]+'.'); render(); };

window.fecharAt = id => {
  const a=byId(S.atendimentos,id);
  abrirModal(`<h3>Fechou contrato · ${esc(a.nome)}</h3>
    ${verFin()?camposHon(a,true):''}
    <div class="grid g2" style="gap:0 14px"><label class="f"><span>Data do fechamento</span><input id="afD" type="date" value="${hoje()}"></label>
    <label class="f"><span>Horário</span><input id="afH" type="time" value="${agoraHM()}"></label></div>
    ${!a.cliente_id?`<label class="chk"><input type="checkbox" id="afC" checked> Cadastrar como cliente agora</label>`:''}
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="afOk">Salvar</button></div>`, {medio:true});
  if($('#hTipo')) ligaHon();
  $('#afOk').onclick=async()=>{
    const row={etapa:'fechou', fechado_em:$('#afD').value||hoje(), fechado_hora:$('#afH').value||agoraHM()};
    if($('#hTipo')) Object.assign(row,lerHon(true));
    const cad=$('#afC')?.checked;
    await salvarAt(id,row); fecharModal(); toast('Contrato fechado! 🎉');
    if(cad) cadastrarCliAt(id); else render();
  };
};
window.perderAt = id => {
  const a=byId(S.atendimentos,id);
  abrirModal(`<h3>Não fechou · ${esc(a.nome)}</h3>
    <div class="grid g2" style="gap:0 14px">
    <label class="f"><span>Motivo</span><select id="apM">${MOTIVOS_AT.map(m=>`<option ${a.motivo_perda===m?'selected':''}>${m}</option>`).join('')}</select></label>
    <label class="f"><span>Até onde chegou</span><input value="${esc(ETAPAS_AT[a.etapa]||'')}" disabled></label>
    </div>
    <label class="f"><span>Observação</span><textarea id="apO" rows="4" placeholder="Opcional: o que a pessoa disse, se vale tentar de novo mais tarde..."></textarea></label>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="apOk">Salvar</button></div>`, {medio:true});
  $('#apOk').onclick=async()=>{
    const o=$('#apO').value.trim();
    await salvarAt(id,{etapa:'perdido', etapa_ant:a.etapa, motivo_perda:$('#apM').value, ...(o?{obs:[a.obs,o].filter(Boolean).join('\n')}:{})});
    fecharModal(); toast('Registrado.'); render();
  };
};
// leva nome, telefone e e-mail para o cadastro de cliente e liga o atendimento ao cliente criado
window.cadastrarCliAt = id => {
  const a=byId(S.atendimentos,id);
  const ja=S.clientes.find(c=>buscaNorm(c.nome).trim()===buscaNorm(a.nome).trim());
  const abre=()=>formCliente(null, async novo=>{ await salvarAt(id,{cliente_id:novo.id}); toast('Cliente cadastrado e ligado ao atendimento.'); render(); }, {nome:a.nome, telefone:a.telefone||'', email:a.email||''});
  if(!ja) return abre();
  abrirModal(`<h3>Cliente já cadastrado?</h3><p>Já existe o cliente <b>${esc(ja.nome)}</b>. É a mesma pessoa?</p>
    <div class="modal-actions"><button class="btn" id="acNovo">Não, cadastrar outro</button><button class="btn pri" id="acLiga">Sim, ligar a este cliente</button></div>`);
  $('#acNovo').onclick=abre;
  $('#acLiga').onclick=async()=>{ await salvarAt(id,{cliente_id:ja.id}); fecharModal(); toast('Atendimento ligado ao cliente.'); render(); };
};

window.formAtendimento = id => {
  const a = id ? byId(S.atendimentos,id) : {data:hoje(), nome:'', telefone:'', email:'', origem:'', area:'', assunto:'', etapa:'novo', valor_proposto:null, valor_fechado:null, retorno:'', motivo_perda:'', cliente_id:null, obs:''};
  const T=S.atendimentos||[], lista=(base,campo)=>[...new Set(base.concat(T.map(x=>x[campo]).filter(Boolean)))];
  const ed=pode('clientes','editar');
  abrirModal(`<h3 style="display:flex;align-items:center;gap:10px">${id?'Atendimento':'Novo atendimento'}${id?pillTempo(a):''}</h3>
  <div class="grid g3" style="gap:0 14px">
    <label class="f" style="grid-column:span 2"><span>Nome *</span><input id="aNome" value="${esc(a.nome)}" placeholder="Nome de quem procurou o escritório"></label>
    <div class="grid g2" style="gap:0 10px"><label class="f"><span>Data do 1º contato</span><input id="aData" type="date" value="${a.data||hoje()}"></label>
    <label class="f"><span>Horário</span><input id="aHora" type="time" value="${id?hm(a.hora):agoraHM()}"></label></div>
    <label class="f"><span>Telefone / WhatsApp</span><input id="aTel" type="tel" inputmode="tel" autocomplete="off" placeholder="(38) 99999-0000" value="${esc(a.telefone?telVivo(a.telefone):'')}"></label>
    <label class="f"><span>E-mail</span><input id="aEmail" type="email" value="${esc(a.email||'')}"></label>
    <label class="f"><span>Como chegou ao escritório</span><input id="aOrig" list="aOrigL" value="${esc(a.origem||'')}" placeholder="Escolha ou escreva"><datalist id="aOrigL">${lista(ORIGENS_AT,'origem').map(o=>`<option value="${esc(o)}">`).join('')}</datalist></label>
    <label class="f"><span>Área</span><input id="aArea" list="aAreaL" value="${esc(a.area||'')}" placeholder="Escolha ou escreva"><datalist id="aAreaL">${lista(AREAS_AT,'area').map(o=>`<option value="${esc(o)}">`).join('')}</datalist></label>
    <label class="f" style="grid-column:span 2"><span>Assunto / resumo do caso</span><input id="aAss" value="${esc(a.assunto||'')}" placeholder="Ex.: aposentadoria negada, divórcio, rescisão..."></label>
    <label class="f"><span>Etapa</span><select id="aEt">${Object.entries(ETAPAS_AT).map(([k,t])=>`<option value="${k}" ${a.etapa===k?'selected':''}>${t}</option>`).join('')}</select></label>
    <label class="f" id="wRet"><span>Retorno (próximo contato)</span><input id="aRet" type="date" value="${a.retorno||''}"></label>
    <label class="f" id="wMot"><span>Motivo de não ter fechado</span><select id="aMot"><option value=""></option>${lista(MOTIVOS_AT,'motivo_perda').map(m=>`<option ${a.motivo_perda===m?'selected':''}>${esc(m)}</option>`).join('')}</select></label>
    ${verFin()?`<label class="f" id="wVF"><span>Pró-labore fechado (R$)</span><input id="aVF" type="number" step="0.01" min="0" value="${a.valor_fechado??''}"></label>`:''}
    <label class="f" id="wCli"><span>Cliente cadastrado</span><select id="aCli"><option value="">— nenhum —</option>${S.clientes.filter(c=>c.ativo!==false||c.id===a.cliente_id).map(c=>`<option value="${c.id}" ${a.cliente_id===c.id?'selected':''}>${esc(c.nome)}</option>`).join('')}</select></label>
  </div>
  ${verFin()?camposHon(a,false):''}
  <label class="f"><span>Observações</span><textarea id="aObs" rows="2">${esc(a.obs||'')}</textarea></label>
  <div class="err" id="aErr"></div>
  <div class="modal-actions">${id&&pode('clientes','excluir')?'<button class="btn danger" id="aDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">${ed?'Cancelar':'Fechar'}</button>${ed?'<button class="btn pri" id="aOk">Salvar</button>':''}</div>`, {largo:true});
  const ajusta=()=>{ const e=$('#aEt').value; $('#wMot').style.display=e==='perdido'?'':'none'; $('#wRet').style.display=['fechou','perdido'].includes(e)?'none':''; if($('#wVF')) $('#wVF').style.display=e==='fechou'&&$('#hTipo').value!=='exito'?'':'none'; $('#wCli').style.display=e==='fechou'||a.cliente_id?'':'none'; };
  if($('#hTipo')){ ligaHon(); $('#hTipo').addEventListener('change',ajusta); }
  $('#aTel').oninput=e=>{ const el=e.target, fim=el.selectionStart===el.value.length; el.value=telVivo(el.value); if(fim) el.selectionStart=el.selectionEnd=el.value.length; };
  $('#aEt').onchange=ajusta; ajusta(); setTimeout(()=>$('#aNome').focus(),50);
  if(!ed) return;
  $('#aOk').onclick=async()=>{
    const num=x=>!$(x)||$(x).value===''?null:Number($(x).value);
    const row={nome:$('#aNome').value.trim(), data:$('#aData').value||hoje(), hora:$('#aHora').value||null, telefone:$('#aTel').value.trim()||null, email:$('#aEmail').value.trim()||null,
      origem:$('#aOrig').value.trim()||null, area:$('#aArea').value.trim()||null, assunto:$('#aAss').value.trim()||null, etapa:$('#aEt').value,
      retorno:$('#aRet').value||null, motivo_perda:$('#aEt').value==='perdido'?($('#aMot').value||null):null, cliente_id:$('#aCli').value||null, obs:$('#aObs').value.trim()||null};
    if($('#hTipo')){ Object.assign(row,lerHon(false)); row.valor_fechado=row.etapa==='fechou'&&row.tipo_honorario!=='exito'?num('#aVF'):null; }
    if(!row.nome){ $('#aErr').textContent='Informe o nome.'; return; }
    if(row.telefone && ![10,11].includes(row.telefone.replace(/\D/g,'').length)){ $('#aErr').textContent='Telefone incompleto: informe o DDD e o número, ex.: (38) 99999-0000.'; $('#aTel').focus(); return; }
    if(row.etapa==='perdido' && a.etapa!=='perdido') row.etapa_ant=a.etapa==='fechou'?'proposta':a.etapa;
    if(id){ await salvarAt(id,row); }
    else { if(['fechou','perdido'].includes(row.etapa)){ row.fechado_em=hoje(); row.fechado_hora=agoraHM(); } const d=await q(sb.from('atendimentos').insert(row).select()); S.atendimentos.unshift(d[0]); const at=d[0], dsc=at.nome+(at.assunto?' · '+at.assunto:'');
      registrarAtos([{tipo:'atendimento', ref_id:at.id, cliente_id:at.cliente_id, descricao:dsc}].concat(at.etapa==='fechou'?[{tipo:'atend_fechado', ref_id:at.id, cliente_id:at.cliente_id, descricao:dsc}]:[])); }
    fecharModal(); toast('Atendimento salvo.'); render();
  };
  if(id&&$('#aDel')) $('#aDel').onclick=()=>confirmar(`Excluir o atendimento de "${a.nome}"?`, async()=>{ await q(sb.from('atendimentos').delete().eq('id',id)); S.atendimentos=S.atendimentos.filter(x=>x.id!==id); fecharModal(); render(); });
};
