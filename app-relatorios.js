/* ===== Relatório do cartão: compras por fatura, categoria ou mês da compra ===== */
function comprasCartao(cartoes){
  const ids=CRF.cartao.length?CRF.cartao:cartoes.map(c=>c.id);
  let L=S.lanc.filter(l=>ids.includes(l.conta_id) && l.tipo!=='transferencia').map(l=>{ const c=byId(S.contas,l.conta_id); return {...l,_c:c,_fat:faturaDe(c,l)}; });
  if(CRF.per!=='tudo'){ if(CRF.de) L=L.filter(l=>l._fat>=CRF.de); if(CRF.ate) L=L.filter(l=>l._fat<=CRF.ate); }
  if(CRF.cat.length) L=L.filter(l=>CRF.cat.includes(l.categoria_id||'∅'));
  if(CRF.cde) L=L.filter(l=>l.data>=CRF.cde); if(CRF.cate) L=L.filter(l=>l.data<=CRF.cate);
  if(CRF.fav.length) L=L.filter(l=>CRF.fav.includes(l.favorecido_id||'∅'));
  const ehPrev=l=>l.previsto&&!l.pago;
  // sem escolha: faturas abertas e pagas (previstos ficam de fora); com escolha: o que estiver marcado
  if(CRF.sit.length) L=L.filter(l=>CRF.sit.includes(ehPrev(l)?'prev':fatPaga(l)?'paga':'aberta')); else L=L.filter(l=>!ehPrev(l));
  if(CRF.parc.length) L=L.filter(l=>CRF.parc.includes(tipoCompra(l)));
  if(CRF.tipo.length) L=L.filter(l=>CRF.tipo.includes(l.tipo==='receita'?'estornos':'compras'));
  if(CRF.vmin!=='') L=L.filter(l=>Number(l.valor)>=Number(CRF.vmin)); if(CRF.vmax!=='') L=L.filter(l=>Number(l.valor)<=Number(CRF.vmax));
  if(CRF.busca){ const b=CRF.busca.toLowerCase(); L=L.filter(l=>(l.descricao+' '+nomeFav(l.favorecido_id)+' '+textoPuro(l.obs)).toLowerCase().includes(b)); }
  return L.sort((a,b)=>a._fat.localeCompare(b._fat)||a.data.localeCompare(b.data));
}
const OPS_SITC = [['aberta','Fatura em aberto'],['paga','Fatura paga'],['prev','Previstos (não confirmados)']];
const valCart = l => (l.tipo==='receita'?-1:1)*Number(l.valor);
const nomeFat = m => m ? MESES[+m.slice(5)-1].slice(0,3)+'/'+m.slice(0,4) : '';
function relCartao(cartoes){
  if(!CRF.de){ CRF.de=ym(addMeses(S.mes+'-01',-5)); CRF.ate=S.mes; }
  const L=comprasCartao(cartoes), tot=L.reduce((a,l)=>a+valCart(l),0);
  const meses=[...new Set(L.map(l=>l._fat))]; const media=meses.length?tot/meses.length:0;
  const g={}; L.forEach(l=>{ const k=CRF.agr==='categoria'?nomeCat(l.categoria_id):CRF.agr==='cartao'?l._c.nome:CRF.agr==='compra'?nomeFat(ym(l.data)):nomeFat(l._fat); const o=g[k]=g[k]||{k,q:0,v:0,ord:CRF.agr==='fatura'?l._fat:CRF.agr==='compra'?ym(l.data):''}; o.q++; o.v+=valCart(l); });
  let G=Object.values(g); G.sort((CRF.agr==='fatura'||CRF.agr==='compra')?(a,b)=>a.ord.localeCompare(b.ord):(a,b)=>b.v-a.v);
  const cats=catsE('despesa');
  const sel=(k,opts)=>`<select onchange="CRF.${k}=this.value;render()">${opts.map(([v,t])=>`<option value="${esc(v)}" ${CRF[k]===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const favs=[...new Set(S.lanc.filter(l=>cartoes.some(c=>c.id===l.conta_id)&&l.favorecido_id).map(l=>l.favorecido_id))].map(id=>[id,nomeFav(id)]).sort((a,b)=>a[1].localeCompare(b[1]));
  const P0=CRF0(), ativos=Object.keys(P0).filter(k=>!['de','ate'].includes(k)&&filtroAtivo(CRF,P0,k)).length;
  const lab=t=>`<span class="muted" style="font-size:12.5px;min-width:120px">${t}</span>`;
  const avanc=`<div class="card no-print" style="margin-bottom:14px;display:grid;gap:10px">
    <div class="filters" style="margin:0">${lab('Cartão e período')}${msCart('CRF','cartao','Todos os cartões','cartões',cartoes.map(c=>[c.id,c.nome]))}
      ${sel('per',[['','Faturas de um período'],['tudo','Todo o período']])}${CRF.per==='tudo'?'':`<span class="muted">de</span><input type="month" value="${CRF.de}" onchange="CRF.de=this.value;render()"><span class="muted">até</span><input type="month" value="${CRF.ate}" onchange="CRF.ate=this.value;render()">`}</div>
    <div class="filters" style="margin:0">${lab('Data da compra')}<input type="date" value="${CRF.cde}" onchange="CRF.cde=this.value;render()"><span class="muted">até</span><input type="date" value="${CRF.cate}" onchange="CRF.cate=this.value;render()"></div>
    <div class="filters" style="margin:0">${lab('Classificação')}${msCart('CRF','cat','Todas as categorias','categorias',[...cats.map(c=>[c.id,c.nome]),['∅','Sem categoria']])}${msCart('CRF','fav','Todos os estabelecimentos','estabelecimentos',[...favs,['∅','Sem estabelecimento']])}${msCart('CRF','tipo','Compras e estornos','tipos',OPS_TIPO)}</div>
    <div class="filters" style="margin:0">${lab('Situação e valor')}${msCart('CRF','sit','Fatura aberta ou paga','situações',OPS_SITC)}${msCart('CRF','parc','À vista, parceladas e fixos','tipos de compra',OPS_PARC)}
      <span class="muted">Valor de</span><input type="number" step="0.01" placeholder="mín." value="${CRF.vmin}" onchange="CRF.vmin=this.value;render()" style="width:110px"><span class="muted">a</span><input type="number" step="0.01" placeholder="máx." value="${CRF.vmax}" onchange="CRF.vmax=this.value;render()" style="width:110px">
      <span class="grow"></span>${ativos?`<button class="btn sm" onclick="Object.assign(CRF,CRF0(),{agr:CRF.agr});render()">Limpar filtros</button>`:''}</div></div>`;
  return `${caixaFiltros('cart', avanc, ativos, `<input id="crB" placeholder="Buscar descrição, estabelecimento..." value="${esc(CRF.busca)}" style="flex:1;min-width:220px;max-width:460px">
    <span class="muted">Agrupar por</span>${sel('agr',[['fatura','Fatura'],['categoria','Categoria'],['compra','Mês da compra'],['cartao','Cartão']])}
    <span class="muted" style="font-size:12.5px">${L.length} lançamento(s)</span>
    <span class="grow"></span><button class="btn" onclick="exportarCartao('excel')">Exportar Excel</button><button class="btn" onclick="exportarCartao('pdf')">PDF / imprimir</button>`)}
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">Total no período</div><div class="val">${brl(tot)}</div><div class="sub">${L.length} lançamento(s)</div></div>
    <div class="card kpi"><div class="lbl">Média por fatura</div><div class="val">${brl(media)}</div><div class="sub">${meses.length} fatura(s)</div></div>
    <div class="card kpi"><div class="lbl">Maior ${CRF.agr==='categoria'?'categoria':CRF.agr==='cartao'?'cartão':'mês'}</div><div class="val">${G.length?brl(Math.max(...G.map(x=>x.v))):'—'}</div><div class="sub">${G.length?esc(G.slice().sort((a,b)=>b.v-a.v)[0].k):''}</div></div>
  </div>
  <div class="grid g2" style="margin-bottom:14px">
    <div class="card" style="padding:0"><div style="padding:16px 18px 0"><h3>Por ${{fatura:'fatura',categoria:'categoria',compra:'mês da compra',cartao:'cartão'}[CRF.agr]}</h3></div><div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>${{fatura:'Fatura',categoria:'Categoria',compra:'Mês',cartao:'Cartão'}[CRF.agr]}</th><th class="num">Qtd.</th><th class="num">Valor</th><th class="num">%</th></tr></thead><tbody>
      ${G.map(x=>`<tr><td><b>${esc(x.k)}</b></td><td class="num">${x.q}</td><td class="num">${brl(x.v)}</td><td class="num muted">${tot?(x.v/tot*100).toFixed(1).replace('.',','):'0'}%</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Sem compras no período.</td></tr>'}
      ${G.length?`<tr><td><b>Total</b></td><td class="num"><b>${L.length}</b></td><td class="num"><b>${brl(tot)}</b></td><td></td></tr>`:''}</tbody></table></div></div>
    <div class="card"><h3>Evolução das faturas</h3><div class="chart-box"><canvas id="chCart"></canvas></div></div>
  </div>
  <div class="card" style="padding:0"><div style="padding:16px 18px 0"><div class="row"><h3 class="grow" style="margin:0">Compras (${L.length})</h3><button class="btn sm no-print" onclick="crRecTog()">${CR_REC?'▾ Mostrar compras':'▴ Esconder compras'}</button></div></div>${CR_REC?'<div style="height:14px"></div>':`<div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>Fatura</th><th>Data da compra</th><th>Descrição</th><th>Categoria</th>${CRF.cartao.length===1?'':'<th>Cartão</th>'}<th>Situação</th><th class="num">Valor</th></tr></thead><tbody>
    ${L.map(l=>`<tr style="cursor:pointer" onclick="formLanc('${l.id}')"><td>${nomeFat(l._fat)}</td><td>${fdata(l.data)}</td><td>${esc(l.descricao)}${sufParc(l)}${l.escopo==='escritorio'&&S.escopo==='pessoal'?' <span class="pill neu" style="font-size:11px;padding:1px 7px">🏢 Escritório</span>':''}${pillTerc(l)}${l.favorecido_id?`<br><span class="muted">${esc(nomeFav(l.favorecido_id))}</span>`:''}</td><td>${esc(nomeCat(l.categoria_id))}</td>${CRF.cartao.length===1?'':`<td>${esc(l._c.nome)}</td>`}<td><span class="pill ${fatPaga(l)?'ok':'wait'}">${fatPaga(l)?'Fatura paga':'Na fatura'}</span></td><td class="num ${l.tipo==='receita'?'pos':''}">${l.tipo==='receita'?'estorno −':''}${brl(l.valor)}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">Nenhuma compra com esses filtros.</td></tr>'}
  </tbody></table></div>`}</div>`;
}
function ligarRelCartao(){
  const b=$('#crB'); if(b) b.oninput=()=>{ clearTimeout(b._t); b._t=setTimeout(()=>{ CRF.busca=b.value; render(); const n=$('#crB'); n.focus(); n.setSelectionRange(n.value.length,n.value.length); },300); };
  const cartoes=contasE().filter(c=>c.tipo==='cartao'&&c.ativo), L=comprasCartao(cartoes);
  const ms=[]; let m=CRF.de||S.mes; while(m<=(CRF.ate||S.mes) && ms.length<60){ ms.push(m); m=ym(addMeses(m+'-01',1)); }
  const el=$('#chCart'); if(el && ms.length) graficos.push(new Chart(el,{type:'bar',data:{labels:ms.map(nomeFat),datasets:[{label:'Fatura',data:ms.map(k=>L.filter(l=>l._fat===k).reduce((a,l)=>a+valCart(l),0)),backgroundColor:CORES[1],borderRadius:4,borderSkipped:'bottom',maxBarThickness:22}]},options:optsBar()}));
}
window.exportarCartao = modo => {
  const cartoes=contasE().filter(c=>c.tipo==='cartao'&&c.ativo), L=comprasCartao(cartoes);
  const ftxt=[CRF.cartao.length?(CRF.cartao.length>1?'Cartões: ':'Cartão: ')+CRF.cartao.map(nomeContaA).join(', '):'Todos os cartões',(CRF.per==='tudo'?'Todo o período':'Faturas de '+nomeFat(CRF.de)+' a '+nomeFat(CRF.ate)),CRF.cat.length?'Categoria: '+CRF.cat.map(x=>x==='∅'?'sem categoria':nomeCat(x)).join(', '):'',CRF.fav.length?'Estabelecimento: '+CRF.fav.map(x=>x==='∅'?'sem':nomeFav(x)).join(', '):'',CRF.cde||CRF.cate?'Compras de '+(fdata(CRF.cde)||'início')+' a '+(fdata(CRF.cate)||'hoje'):'',CRF.sit.length?txtMs(CRF.sit,OPS_SITC):'',CRF.parc.length?txtMs(CRF.parc,OPS_PARC):'',CRF.tipo.length?txtMs(CRF.tipo,OPS_TIPO):'',CRF.vmin!==''||CRF.vmax!==''?'Valor '+(CRF.vmin||'0')+' a '+(CRF.vmax||'∞'):'',CRF.busca?'Busca: '+CRF.busca:''].filter(Boolean).join(' · ');
  relatorioLista({modo, itens:L, cols:[['fat','Fatura',l=>nomeFat(l._fat)],['data','Data da compra',l=>fdata(l.data)],['desc','Descrição',l=>l.descricao+(l.total_parcelas>1?` (${l.parcela}/${l.total_parcelas})`:'')],
      ['fav','Estabelecimento',l=>nomeFav(l.favorecido_id)],['cat','Categoria',l=>nomeCat(l.categoria_id)],['cart','Cartão',l=>l._c.nome],['sit','Situação',l=>fatPaga(l)?'Fatura paga':'Na fatura'],['obs','Observações',l=>l.obs||''],['valor','Valor',l=>valCart(l),true]],
    presets:[['simples','Simples',['fat','data','desc','valor']],['completo','Completo',['fat','data','desc','fav','cat','cart','valor']]],
    filtrosTxt:ftxt, lsKey:'fbb_cart_cols', padrao:'fat,data,desc,cat,valor', titulo:'Relatório do cartão de crédito', arquivo:'Cartao', largas:['obs']});
};
/* quando o total pago cobre a fatura, as compras dela passam a "Pago" */
function itensFatura(c, mes){ return S.lanc.filter(l=>l.conta_id===c.id && l.tipo!=='transferencia' && faturaDe(c,l)===mes && !(l.previsto && !l.pago)); }
function faturaQuitada(c, mes){
  const it=itensFatura(c,mes); const total=it.reduce((s,l)=>s+(l.tipo==='despesa'?1:-1)*Number(l.valor),0);
  const pago=S.lanc.filter(l=>l.tipo==='transferencia' && l.conta_destino_id===c.id && l.obs===('fatura:'+mes)).reduce((s,l)=>s+Number(l.valor),0);
  return total>0 && pago>=total-0.005;
}
async function quitarFatura(c, mes, dataPg){
  if(!faturaQuitada(c,mes)) return 0;
  const abertos=itensFatura(c,mes).filter(l=>!l.pago); if(!abertos.length) return 0;
  const upd={pago:true,data_pagamento:dataPg,previsto:false};
  await q(sb.from('lancamentos').update(upd).in('id',abertos.map(l=>l.id))); abertos.forEach(l=>Object.assign(l,upd));
  return abertos.length;
}
// Compra lançada ou movida para uma fatura que já tem pagamento registrado: se o pagamento cobre o total, ela é quitada junto.
// Devolve {n: compras quitadas, falta: [{c, mes, falta}]} das faturas com pagamento que ainda não fecha o total.
const pagtosFatura = (c, mes) => S.lanc.filter(l=>l.tipo==='transferencia' && l.conta_destino_id===c.id && l.obs===('fatura:'+mes));
async function reconciliarFaturas(cs){
  let n=0; const falta=[];
  for(const c of (cs||S.contas.filter(x=>x.tipo==='cartao')).filter(Boolean)){
    const meses=new Set(S.lanc.filter(l=>l.conta_id===c.id && l.tipo==='despesa' && !l.pago && !l.previsto).map(l=>faturaDe(c,l)));
    for(const m of meses){ const pg=pagtosFatura(c,m); if(!pg.length) continue;
      const r=await quitarFatura(c, m, pg.map(l=>l.data_pagamento||l.data).sort().pop()); n+=r;
      if(!r){ const it=itensFatura(c,m), tot=it.reduce((s,l)=>s+(l.tipo==='despesa'?1:-1)*Number(l.valor),0), pago=pg.reduce((s,l)=>s+Number(l.valor),0);
        if(tot-pago>0.004) falta.push({c, mes:m, falta:Math.round((tot-pago)*100)/100}); } }
  }
  return {n, falta};
}
window.pagarFatura = (cartaoId, valor, mesFat) => {
  const c = byId(S.contas,cartaoId); mesFat = mesFat || S.mes;
  const origens = contasE().filter(x=>x.tipo!=='cartao'&&x.ativo);
  abrirModal(`<h3>Pagar fatura · ${esc(c.nome)}</h3>
    <label class="f"><span>De qual conta saiu o dinheiro para pagar esta fatura?</span><select id="pfConta"><option value="">Escolha a conta…</option>${origens.map(o=>`<option value="${o.id}">${esc(o.nome)}</option>`).join('')}</select></label>
    <div class="fgrid"><label class="f"><span>Valor</span><input id="pfValor" type="number" step="0.01" value="${valor.toFixed(2)}"></label>
    <label class="f"><span>Data do pagamento</span><input id="pfData" type="date" value="${hoje()}"></label></div>
    <div class="err" id="pfErr" style="color:#c0392b;font-size:13px"></div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="pfOk">Confirmar pagamento</button></div>`);
  setTimeout(()=>$('#pfConta')?.focus(), 50);
  $('#pfConta').onchange = () => { $('#pfErr').textContent=''; $('#pfConta').style.borderColor=''; };
  $('#pfOk').onclick = async () => {
    if(!origens.length){ toast('Cadastre uma conta corrente antes.'); return; }
    if(!$('#pfConta').value){ $('#pfErr').textContent='Escolha de qual conta saiu o dinheiro para pagar a fatura.'; $('#pfConta').style.borderColor='#c0392b'; $('#pfConta').focus(); return; }
    const d=$('#pfData').value;
    const row = {escopo:S.escopo,tipo:'transferencia',descricao:'Pagamento fatura '+c.nome,valor:Number($('#pfValor').value),data:d,vencimento:d,pago:true,data_pagamento:d,conta_id:$('#pfConta').value,conta_destino_id:c.id,obs:'fatura:'+mesFat};
    const ins = await q(sb.from('lancamentos').insert(row).select()); S.lanc=ins.concat(S.lanc);
    const r = await quitarFatura(c, mesFat, d);
    fecharModal(); toast(r?'Fatura paga. '+r+' compra(s) quitada(s).':'Pagamento registrado. A fatura ainda tem saldo em aberto.'); render();
  };
};

/* ---------- ORÇAMENTO ---------- */
VIEWS.orcamento = () => {
  const cats = catsE('despesa');
  const gasto = id => lancE().filter(l=>l.tipo==='despesa'&&l.categoria_id===id&&ym(l.data)===S.mes).reduce((s,l)=>s+Number(l.valor),0);
  const comOrc = cats.filter(c=>c.orcamento_mensal>0);
  const totO = comOrc.reduce((s,c)=>s+Number(c.orcamento_mensal),0), totG = comOrc.reduce((s,c)=>s+gasto(c.id),0);
  $('#view').innerHTML = `
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">Orçado no mês</div><div class="val">${brl(totO)}</div></div>
    <div class="card kpi"><div class="lbl">Gasto nas categorias orçadas</div><div class="val">${brl(totG)}</div></div>
    <div class="card kpi"><div class="lbl">Disponível</div><div class="val ${totO-totG<0?'neg':'pos'}">${brl(totO-totG)}</div></div>
  </div>
  <div class="card"><h3>Por categoria <span class="muted" style="font-weight:400">· defina o limite mensal no campo à direita</span></h3>
  ${cats.map(c=>{ const g=gasto(c.id), o=Number(c.orcamento_mensal)||0, p=o?Math.min(100,g/o*100):0;
    return `<div class="list-item" style="display:block"><div class="row"><span class="grow"><b>${esc(c.nome)}</b> <span class="muted">${brl(g)}${o?' de '+brl(o):''}</span>${o&&g>o?' <span class="pill late">Estourou '+brl(g-o)+'</span>':''}</span>
      <input type="number" step="0.01" placeholder="Limite" value="${o||''}" style="width:120px;padding:5px 8px;border:1px solid var(--line);border-radius:6px" onchange="salvarOrc('${c.id}',this.value)"></div>
      ${o?`<div class="bar ${g>o?'over':''}"><i style="width:${p}%"></i></div>`:''}</div>`; }).join('')}
  </div>`;
};
window.salvarOrc = async (id,v) => { const val = v===''?null:Number(v); await q(sb.from('categorias').update({orcamento_mensal:val}).eq('id',id)); byId(S.categorias,id).orcamento_mensal=val; VIEWS.orcamento(); toast('Orçamento salvo.'); };

/* ---------- METAS ---------- */
VIEWS.metas = () => {
  const M = S.metas.filter(m=>m.escopo===S.escopo);
  $('#view').innerHTML = `<div class="filters"><button class="btn pri" onclick="formMeta()">+ Nova meta</button></div>
  <div class="grid g3">${M.map(m=>{ const p=Math.min(100,m.valor_atual/m.valor_alvo*100);
    let mensal=''; if(m.prazo && m.valor_atual<m.valor_alvo){ const [y1,m1]=hoje().split('-').map(Number),[y2,m2]=m.prazo.split('-').map(Number); const n=Math.max(1,(y2-y1)*12+(m2-m1)); mensal=`Guardar ${brl((m.valor_alvo-m.valor_atual)/n)} por mês até ${fdata(m.prazo)}`; }
    return `<div class="card"><h3>${esc(m.nome)}</h3><div class="kpi"><div class="val">${brl(m.valor_atual)}</div><div class="sub">de ${brl(m.valor_alvo)} · ${p.toFixed(0)}%</div></div><div class="bar"><i style="width:${p}%"></i></div><p class="muted" style="font-size:12.5px">${mensal}</p><div class="row"><button class="btn sm" onclick="aportar('${m.id}')">Registrar aporte</button><button class="btn sm" onclick="formMeta('${m.id}')">Editar</button></div></div>`; }).join('') || '<div class="card empty">Nenhuma meta ainda.</div>'}</div>`;
};
window.formMeta = id => {
  const m = id?byId(S.metas,id):{nome:'',valor_alvo:'',valor_atual:0,prazo:''};
  abrirModal(`<h3>${id?'Editar':'Nova'} meta</h3>
  <label class="f"><span>Nome</span><input id="mNome" value="${esc(m.nome)}"></label>
  <div class="fgrid"><label class="f"><span>Valor alvo</span><input id="mAlvo" type="number" step="0.01" value="${m.valor_alvo}"></label>
  <label class="f"><span>Já guardado</span><input id="mAtual" type="number" step="0.01" value="${m.valor_atual}"></label>
  <label class="f s2"><span>Prazo</span><input id="mPrazo" type="date" value="${m.prazo||''}"></label></div>
  <div class="modal-actions">${id?`<button class="btn danger" id="mDel" style="margin-right:auto">Excluir</button>`:''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="mOk">Salvar</button></div>`);
  $('#mOk').onclick = async () => {
    const row={escopo:S.escopo,nome:$('#mNome').value.trim(),valor_alvo:Number($('#mAlvo').value),valor_atual:Number($('#mAtual').value)||0,prazo:$('#mPrazo').value||null};
    if(!row.nome||!row.valor_alvo){ toast('Preencha nome e valor alvo.'); return; }
    if(id){ await q(sb.from('metas').update(row).eq('id',id)); Object.assign(m,row); } else { const d=await q(sb.from('metas').insert(row).select()); S.metas.push(...d); }
    fecharModal(); render();
  };
  if(id) $('#mDel').onclick = () => confirmar('Excluir esta meta?', async()=>{ await q(sb.from('metas').delete().eq('id',id)); S.metas=S.metas.filter(x=>x.id!==id); render(); });
};
window.aportar = id => {
  const m=byId(S.metas,id);
  abrirModal(`<h3>Aporte em ${esc(m.nome)}</h3><label class="f"><span>Valor (use negativo para retirada)</span><input id="apV" type="number" step="0.01"></label>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="apOk">Salvar</button></div>`);
  $('#apOk').onclick = async()=>{ const v=Number(m.valor_atual)+Number($('#apV').value||0); await q(sb.from('metas').update({valor_atual:v}).eq('id',id)); m.valor_atual=v; fecharModal(); render(); };
};

/* ---------- HONORÁRIOS ---------- */
const NAT = {contratual:'Contratual',exito:'Êxito',sucumbencia:'Sucumbência',consulta:'Consulta'};
const PRESETS_PER = [['mes','Mês selecionado'],['mesant','Mês anterior'],['tri','Trimestre'],['sem','Semestre'],['ano','Ano'],['12m','Últimos 12 meses'],['tudo','Todo o período'],['pers','Personalizado']];
const HF_PADRAO = { preset:'mes', de:'', ate:'', regime:'vencimento', sit:'', nat:'', clis:[], procs:[], forma:'', vmin:'', vmax:'', busca:'', ordem:'data' };
const HF = JSON.parse(JSON.stringify(HF_PADRAO));
const optsClis = () => S.clientes.map(c=>[c.id,nomeCliExib(c)]).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')).concat([['∅','Sem cliente']]);
const optsProcs = () => S.processos.map(p=>[p.id,(p.numero||'sem número')+' · '+nomeCli(p.cliente_id)]).sort((a,b)=>a[1].localeCompare(b[1])).concat([['∅','Sem processo']]);
const selF = (F,ctx,k,opts,vazio) => `<select onchange="relSet('${k}',this.value,'${ctx}')">${vazio?`<option value="">${vazio}</option>`:''}${opts.map(([v,t])=>`<option value="${v}" ${F[k]===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
const textoBusca = l => (l.descricao+' '+textoPuro(l.obs)+' '+nomeCli(l.cliente_id)+' '+nomeFav(l.favorecido_id)+' '+(byId(S.processos,l.processo_id)?.numero||'')).toLowerCase();
const nFiltrosDe = (F,P,lista,multi) => { let n=0; lista.forEach(k=>{ if(F[k]!==P[k]) n++; }); multi.forEach(k=>{ if(F[k].length) n++; }); return n; };
window.filtrosLimpar = ctx => { const P = ctx==='hon'?HF_PADRAO:CUF_PADRAO; Object.assign(FILTROS[ctx], JSON.parse(JSON.stringify(P))); render(); };
// filtros que não dependem de data nem de situação (os quadros do topo usam só estes)
function honBase(){
  const b=HF.busca.trim().toLowerCase();
  return lancE().filter(l=>l.tipo==='receita' && l.natureza_honorario).filter(l=>
    (!HF.nat || l.natureza_honorario===HF.nat) && (!HF.clis.length || HF.clis.includes(l.cliente_id||'∅')) && (!HF.procs.length || HF.procs.includes(l.processo_id||'∅'))
    && (!HF.forma || (HF.forma==='∅' ? !l.forma_pagamento : l.forma_pagamento===HF.forma))
    && (HF.vmin==='' || Number(l.valor)>=Number(HF.vmin)) && (HF.vmax==='' || Number(l.valor)<=Number(HF.vmax)) && (!b || textoBusca(l).includes(b)));
}
const honRef = l => HF.regime==='caixa' ? (l.pago?(l.data_pagamento||l.data):null) : HF.regime==='competencia' ? l.data : (l.vencimento||l.data);
function honLista(){
  const [de,ate]=periodoPreset(HF.preset, HF); HF.de=de; HF.ate=ate;
  let L=honBase().filter(l=>{ const d=honRef(l); return d && d>=de && d<=ate; });
  if(HF.sit==='aberto') L=L.filter(l=>!l.pago); else if(HF.sit==='vencido') L=L.filter(l=>!l.pago && (l.vencimento||l.data)<hoje()); else if(HF.sit==='pago') L=L.filter(l=>l.pago);
  const o=HF.ordem;
  return L.sort((a,b)=> o==='valor' ? Number(b.valor)-Number(a.valor) : o==='cliente' ? nomeCli(a.cliente_id).localeCompare(nomeCli(b.cliente_id),'pt-BR') : o==='data_desc' ? (honRef(b)||'').localeCompare(honRef(a)||'') : (honRef(a)||'').localeCompare(honRef(b)||''));
}
VIEWS.honorarios = () => {
  const H = honBase(), L = honLista(), de=HF.de, ate=HF.ate, noPer=d=>d && d>=de && d<=ate;
  const sum=a=>a.reduce((s,l)=>s+Number(l.valor),0);
  const receb = H.filter(l=>l.pago && noPer(l.data_pagamento||l.data)), prev = H.filter(l=>noPer(l.vencimento||l.data));
  const aberto = H.filter(l=>!l.pago), venc = aberto.filter(l=>(l.vencimento||l.data)<hoje());
  // sucumbência é paga pela parte contrária: fica fora de "clientes em atraso" e ganha quadro próprio
  const ehSuc = l => l.natureza_honorario==='sucumbencia';
  const vencCli = venc.filter(l=>!ehSuc(l)), sucAb = aberto.filter(ehSuc).sort((a,b)=>(a.vencimento||a.data).localeCompare(b.vencimento||b.data));
  const porCli={}; vencCli.forEach(l=>{ const k=l.cliente_id||'—'; porCli[k]=porCli[k]||{v:0,n:0,mais:l.vencimento||l.data}; porCli[k].v+=Number(l.valor); porCli[k].n++; if((l.vencimento||l.data)<porCli[k].mais) porCli[k].mais=l.vencimento||l.data; });
  const porNat = Object.keys(NAT).map(k=>[NAT[k], sum(receb.filter(l=>l.natureza_honorario===k))]);
  const perTxt = HF.preset==='tudo' ? 'todo o período' : `${fdata(de)} a ${fdata(ate)}`;
  const formas = [...new Set(lancE().filter(l=>l.tipo==='receita'&&l.natureza_honorario&&l.forma_pagamento).map(l=>l.forma_pagamento))].sort().map(f=>[f,f]).concat([['∅','Sem forma informada']]);
  const seg = (v,t) => `<button class="${HF.sit===v?'on':''}" onclick="relSet('sit','${v}','hon')">${t}</button>`;
  const filtros = caixaFiltros('hon', `<div class="card no-print" style="margin-bottom:14px">
    <div class="filters" style="margin-bottom:8px">
      ${selF(HF,'hon','preset',PRESETS_PER)}
      <input type="date" value="${HF.preset==='tudo'?'':de}" onchange="relSet('de',this.value,'hon')" title="De"> <span class="muted">a</span> <input type="date" value="${HF.preset==='tudo'?'':ate}" onchange="relSet('ate',this.value,'hon')" title="Até">
      ${selF(HF,'hon','regime',[['vencimento','Pelo vencimento'],['caixa','Pelo recebimento'],['competencia','Pela data (competência)']])}
      ${selF(HF,'hon','nat',Object.entries(NAT).map(([v,t])=>[v,'Honorário '+t.toLowerCase()]),'Todas as naturezas')}
      ${selF(HF,'hon','forma',formas,'Qualquer forma de pagamento')}
    </div>
    <div class="filters" style="margin-bottom:8px">
      ${multiSel('clis','Clientes',optsClis(),'hon')}
      ${multiSel('procs','Processos',optsProcs(),'hon')}
      <span class="muted">Valor de</span><input type="number" step="0.01" min="0" data-fid="vmin-hon" value="${HF.vmin}" placeholder="mín." style="width:95px" onchange="relSet('vmin',this.value,'hon')"><span class="muted">a</span><input type="number" step="0.01" min="0" data-fid="vmax-hon" value="${HF.vmax}" placeholder="máx." style="width:95px" onchange="relSet('vmax',this.value,'hon')">
    </div>
    <div class="filters" style="margin-bottom:0">
      <span class="muted">Ordenar</span>${selF(HF,'hon','ordem',[['data','Mais antigos primeiro'],['data_desc','Mais recentes primeiro'],['valor','Maior valor'],['cliente','Cliente (A-Z)']])}
      <span class="grow"></span>
      <button class="btn" onclick="filtrosLimpar('hon')">Limpar filtros</button>
      <button class="btn" onclick="exportarHon()">Exportar Excel</button>
      <button class="btn" onclick="window.print()">PDF / imprimir</button>
    </div></div>`, nFiltrosDe(HF,HF_PADRAO,['preset','regime','nat','forma','vmin','vmax','busca'],['clis','procs']));
  $('#view').innerHTML = filtros + `
  <div class="filters">
    <div class="seg">${seg('','Todos')}${seg('aberto','Em aberto')}${seg('vencido','Vencidos')}${seg('pago','Recebidos')}</div>
    <input data-fid="busca-hon" placeholder="Buscar cliente, descrição, nº do processo..." style="min-width:280px" value="${esc(HF.busca)}" oninput="FILTROS.hon.busca=this.value;relAtualizar('hon')">
    <span class="grow"></span><button class="btn pri no-print" onclick="formLanc(null,{tipo:'receita',natureza_honorario:'contratual'})">+ Novo honorário</button>
  </div>
  <div class="grid g4">
    <div class="card kpi"><div class="lbl">Recebido no período</div><div class="val pos">${brl(sum(receb))}</div><div class="sub">${perTxt}</div></div>
    <div class="card kpi"><div class="lbl">Previsto no período</div><div class="val">${brl(sum(prev))}</div><div class="sub">pelo vencimento</div></div>
    <div class="card kpi"><div class="lbl">Carteira a receber</div><div class="val">${brl(sum(aberto))}</div><div class="sub">${aberto.length} parcela(s)${sucAb.length?` · ${brl(sum(sucAb))} de sucumbência`:''}</div></div>
    <div class="card kpi"><div class="lbl">Em atraso (clientes)</div><div class="val ${vencCli.length?'neg':''}">${brl(sum(vencCli))}</div><div class="sub">${Object.keys(porCli).length} cliente(s)${venc.length>vencCli.length?` · + ${brl(sum(venc)-sum(vencCli))} de sucumbência vencida`:''}</div></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Recebido no período por natureza</h3>${porNat.map(([n,v])=>`<div class="list-item"><span class="grow" style="flex:1">${n}</span><b>${brl(v)}</b></div>`).join('')}</div>
    <div class="card"><h3>Clientes em atraso</h3>${Object.entries(porCli).sort((a,b)=>b[1].v-a[1].v).map(([id,o])=>`<div class="list-item"><span class="grow" style="flex:1">${esc(id==='—'?'Sem cliente':nomeCli(id))}<br><span class="muted">${o.n} parcela(s) · desde ${fdata(o.mais)}</span></span><b class="neg">${brl(o.v)}</b></div>`).join('')||'<div class="empty">Nenhum cliente em atraso.</div>'}<p class="muted" style="font-size:12px;margin:8px 0 0">Sem sucumbência: ela é paga pela parte contrária e aparece no quadro abaixo.</p></div>
  </div>
  ${sucAb.length?`<div class="card" style="margin-top:14px;border-left:4px solid #7a5cc2"><h3>Sucumbência a receber · ${brl(sum(sucAb))} <span class="muted" style="font-weight:400;font-size:13px">paga pela parte contrária, não pelo cliente</span></h3>
    ${sucAb.map(l=>{ const p=byId(S.processos,l.processo_id), v=(l.vencimento||l.data)<hoje();
      return `<div class="list-item"><span style="flex:1"><b>${esc(p?.parte_contraria||'Parte contrária não informada no processo')}</b> <span class="pill suc">Sucumbência</span><br><span class="muted">${p?'Processo '+esc(p.numero||'sem número')+' · ':''}cliente: ${esc(nomeCli(l.cliente_id)||'—')} · vencimento ${fdata(l.vencimento||l.data)}</span></span><b class="${v?'neg':''}">${brl(l.valor)}</b>${v?'<span class="pill late">Vencida</span>':''}<button class="btn sm no-print" onclick="formLanc('${l.id}')">Editar</button></div>`; }).join('')}</div>`:''}
  <div class="card" style="margin-top:14px;padding:0"><div style="padding:16px 18px 0"><h3>Honorários · ${perTxt} <span class="muted" style="font-weight:400;font-size:13px">(${{vencimento:'pelo vencimento',caixa:'pelo recebimento',competencia:'pela data'}[HF.regime]})</span></h3></div><div class="tbl-wrap">${tabelaHon(L)}</div></div>`;
};
function tabelaHon(L){
  if(!L.length) return '<div class="empty">Nada encontrado com esses filtros.</div>';
  return `<table><thead><tr><th>Vencimento</th><th>Recebido em</th><th>Cliente</th><th>Processo</th><th>Natureza</th><th>Descrição</th><th>Situação</th><th class="num">Valor</th><th class="no-print"></th></tr></thead><tbody>${L.map(l=>{const st=statusL(l); const p=byId(S.processos,l.processo_id);
    return `<tr><td>${fdata(l.vencimento||l.data)}</td><td>${l.pago?fdata(l.data_pagamento||l.data):''}</td><td>${esc(nomeCli(l.cliente_id))}${l.natureza_honorario==='sucumbencia'?`<br><span class="muted" style="font-size:12px">paga: ${esc(p?.parte_contraria||'parte contrária')}</span>`:''}</td><td>${esc(p?.numero||'')}</td><td>${l.natureza_honorario==='sucumbencia'?'<span class="pill suc">Sucumbência</span>':NAT[l.natureza_honorario]||''}</td><td>${esc(l.descricao)}${sufParc(l)}</td><td><span class="pill ${st.cls}">${st.t}</span></td><td class="num">${brl(l.valor)}</td><td class="num no-print" style="white-space:nowrap">${btnBoleto(l)} ${!l.pago&&!ehCompraCartao(l)?`<button class="btn sm" onclick="baixar('${l.id}')">Baixar</button> `:''}<button class="btn sm" onclick="formLanc('${l.id}')">Editar</button></td></tr>`;}).join('')}
    <tr><td colspan="7"><b>Total (${L.length})</b></td><td class="num"><b>${brl(L.reduce((s,l)=>s+Number(l.valor),0))}</b></td><td class="no-print"></td></tr></tbody></table>`;
}
window.exportarHon = () => {
  const L=honLista(), wb=XLSX.utils.book_new();
  const rows=L.map(l=>({Vencimento:fdata(l.vencimento||l.data),'Recebido em':l.pago?fdata(l.data_pagamento||l.data):'',Cliente:nomeCliPuro(l.cliente_id),'Quem paga':l.natureza_honorario==='sucumbencia'?(byId(S.processos,l.processo_id)?.parte_contraria||'Parte contrária'):'Cliente',Processo:byId(S.processos,l.processo_id)?.numero||'',Natureza:NAT[l.natureza_honorario]||'',Descrição:l.descricao+(l.total_parcelas>1?` (${l.parcela}/${l.total_parcelas})`:''),'Forma de pagamento':l.forma_pagamento||'',Situação:statusL(l).t,Valor:Number(l.valor)}));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Honorários');
  XLSX.writeFile(wb, `honorarios_${HF.de}_a_${HF.ate}.xlsx`);
};

/* ---------- CUSTAS ---------- */
const CUF_PADRAO = { preset:'tudo', de:'', ate:'', sit:'abertas', clis:[], procs:[], vmin:'', vmax:'', busca:'', ordem:'data' };
const CUF = JSON.parse(JSON.stringify(CUF_PADRAO));
function custasBase(){
  const b=CUF.busca.trim().toLowerCase();
  return lancE().filter(l=>l.tipo==='despesa' && l.reembolsavel).filter(l=>
    (!CUF.clis.length || CUF.clis.includes(l.cliente_id||'∅')) && (!CUF.procs.length || CUF.procs.includes(l.processo_id||'∅'))
    && (CUF.vmin==='' || Number(l.valor)>=Number(CUF.vmin)) && (CUF.vmax==='' || Number(l.valor)<=Number(CUF.vmax)) && (!b || textoBusca(l).includes(b)));
}
function custasLista(){
  const [de,ate]=periodoPreset(CUF.preset, CUF); CUF.de=de; CUF.ate=ate;
  let L=custasBase().filter(l=>l.data>=de && l.data<=ate);
  if(CUF.sit==='abertas') L=L.filter(l=>!l.reembolsado); else if(CUF.sit==='reemb') L=L.filter(l=>l.reembolsado);
  const o=CUF.ordem; return L.sort((a,b)=> o==='valor' ? Number(b.valor)-Number(a.valor) : o==='data_desc' ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data));
}
VIEWS.custas = () => {
  const B=custasBase(), L=custasLista(), sum=a=>a.reduce((s,l)=>s+Number(l.valor),0), sumR=a=>a.reduce((s,l)=>s+aReembolsar(l),0);
  const abertas=B.filter(l=>!l.reembolsado), noPer=L.filter(l=>l.reembolsado);
  const porCli={}; L.forEach(l=>{ const k=l.cliente_id||'—'; (porCli[k]=porCli[k]||[]).push(l); });
  const grupos=Object.entries(porCli).sort((a,b)=>sum(b[1])-sum(a[1]));
  const cliCred=[...new Set(lancE().filter(ehAdiantCustas).map(l=>l.cliente_id).filter(Boolean))].map(id=>[id,creditoCli(id)]).filter(x=>Math.abs(x[1])>0.004);
  // cliente com crédito sobrando aparece mesmo sem custa nesta lista
  cliCred.forEach(([id])=>{ if(!porCli[id] && (!CUF.clis.length || CUF.clis.includes(id)) && !CUF.busca.trim()) grupos.push([id,[]]); });
  const perTxt = CUF.preset==='tudo' ? 'todo o período' : `${fdata(CUF.de)} a ${fdata(CUF.ate)}`;
  const seg = (v,t) => `<button class="${CUF.sit===v?'on':''}" onclick="relSet('sit','${v}','custas')">${t}</button>`;
  const filtros = caixaFiltros('custas', `<div class="card no-print" style="margin-bottom:14px">
    <div class="filters" style="margin-bottom:8px">
      ${selF(CUF,'custas','preset',PRESETS_PER)}
      <input type="date" value="${CUF.preset==='tudo'?'':CUF.de}" onchange="relSet('de',this.value,'custas')" title="De"> <span class="muted">a</span> <input type="date" value="${CUF.preset==='tudo'?'':CUF.ate}" onchange="relSet('ate',this.value,'custas')" title="Até">
      ${multiSel('clis','Clientes',optsClis(),'custas')}
      ${multiSel('procs','Processos',optsProcs(),'custas')}
      <span class="muted">Valor de</span><input type="number" step="0.01" min="0" data-fid="vmin-custas" value="${CUF.vmin}" placeholder="mín." style="width:95px" onchange="relSet('vmin',this.value,'custas')"><span class="muted">a</span><input type="number" step="0.01" min="0" data-fid="vmax-custas" value="${CUF.vmax}" placeholder="máx." style="width:95px" onchange="relSet('vmax',this.value,'custas')">
    </div>
    <div class="filters" style="margin-bottom:0">
      <span class="muted">Ordenar</span>${selF(CUF,'custas','ordem',[['data','Mais antigas primeiro'],['data_desc','Mais recentes primeiro'],['valor','Maior valor']])}
      <span class="grow"></span>
      <button class="btn" onclick="filtrosLimpar('custas')">Limpar filtros</button>
      <button class="btn" onclick="exportarCustas()">Exportar Excel</button>
      <button class="btn" onclick="window.print()">PDF / imprimir</button>
    </div></div>`, nFiltrosDe(CUF,CUF_PADRAO,['preset','vmin','vmax','busca'],['clis','procs']));
  $('#view').innerHTML = filtros + `
  <div class="filters">
    <div class="seg">${seg('abertas','A reembolsar')}${seg('reemb','Reembolsadas')}${seg('','Todas')}</div>
    <input data-fid="busca-custas" placeholder="Buscar cliente, descrição, nº do processo..." style="min-width:280px" value="${esc(CUF.busca)}" oninput="FILTROS.custas.busca=this.value;relAtualizar('custas')">
    <span class="grow"></span><button class="btn pri no-print" onclick="formLanc(null,{tipo:'despesa',reembolsavel:true})">+ Nova custa adiantada</button>
  </div>
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">A reembolsar pelos clientes</div><div class="val">${brl(sumR(abertas))}</div><div class="sub">${abertas.length} lançamento(s) · desde o início</div></div>
    <div class="card kpi"><div class="lbl">Nesta lista</div><div class="val">${brl(sum(L))}</div><div class="sub">${L.length} lançamento(s) · ${perTxt}</div></div>
    ${CUF.sit!=='abertas'?`<div class="card kpi"><div class="lbl">Já reembolsadas na lista</div><div class="val pos">${brl(sum(noPer))}</div><div class="sub">${noPer.length} lançamento(s)</div></div>`:''}
  </div>
  ${grupos.map(([id,arr])=>{ const ab=arr.filter(l=>!l.reembolsado), R=id!=='—'?resumoAdiant(id):{tem:false}, podeCred=R.tem&&ab.length&&R.saldo>=sumR(ab)-0.004;
    const box=(lbl,v,cls='',tit='')=>`<div style="padding:6px 12px;border-radius:7px;background:#f4f7fc;min-width:130px" title="${tit}"><div class="muted" style="font-size:11.5px">${lbl}</div><div style="font-weight:700;font-size:15px" class="${cls}">${brl(v)}</div></div>`;
    return `<div class="card" style="margin-bottom:14px"><div class="row" style="margin-bottom:8px"><h3 class="grow" style="margin:0">${esc(id==='—'?'Sem cliente':nomeCli(id))}</h3>
      ${R.tem?`<button class="btn sm no-print" onclick="S.area='proc';lsSet('fbb_area','proc');abrirCliente('${id}')">Ver extrato</button>`:''}
      ${ab.length?`<button class="btn sm pri no-print" onclick="reembolsar(null,null,'${ab.map(l=>l.id).join(',')}')">${podeCred?'Descontar do crédito':'Registrar reembolso'}${ab.length>1?` das ${ab.length} (${brl(sumR(ab))})`:''}</button>`:''}</div>
    <div class="row" style="flex-wrap:wrap;gap:8px;margin-bottom:10px">
      ${box('Custas nesta lista',sum(arr))}
      ${box('A reembolsar',sumR(ab),sumR(ab)>0.004?'neg':'','Custas ainda não pagas pelo cliente nem descontadas do crédito')}
      ${R.tem?box('Adiantado pelo cliente',R.rec,'','Dinheiro que o cliente deixou para as custas (desde o início)')+box('Usado em custas',R.usado,'','Custas pagas com o adiantamento (desde o início)')+(R.dev>0.004?box('Devolvido ao cliente',R.dev):'')+box('Crédito disponível',R.saldo,R.saldo<-0.004?'neg':'pos','Adiantado − usado − devolvido'):''}
    </div>
    ${arr.length?'':'<div class="muted" style="font-size:12.5px">Nenhuma custa nesta lista.</div>'}<table><tbody>${arr.map(l=>{ const p=byId(S.processos,l.processo_id); return `<tr><td>${fdata(l.data)}</td><td>${esc(l.descricao)}${p?.numero?`<br><span class="muted">${esc(p.numero)}</span>`:''}</td><td class="num">${brl(l.valor)}${!l.devolvido_credito&&credUsado(l)>0.004?`<br><span class="muted" style="font-size:12px">${brl(credUsado(l))} do adiantamento${l.reembolsado?'':' · '+brl(aReembolsar(l))+' a receber'}</span>`:''}</td><td class="num no-print" style="white-space:nowrap">${l.reembolsado?(l.devolvido_credito?'<span class="pill ok">Paga com adiantamento</span>':'<span class="pill ok">Reembolsada</span>'):`<button class="btn sm" onclick="reembolsar(null,'${l.id}')">Reembolsado</button>`} <button class="btn sm" onclick="formLanc('${l.id}')">Editar</button></td></tr>`; }).join('')}</tbody></table></div>`; }).join('') || `<div class="card empty">${CUF.sit==='abertas'&&!nFiltrosDe(CUF,CUF_PADRAO,['preset','vmin','vmax','busca'],['clis','procs'])?'Nenhuma custa pendente de reembolso.':'Nada encontrado com esses filtros.'}</div>`}`;
};
window.exportarCustas = () => {
  const L=custasLista(), wb=XLSX.utils.book_new();
  const rows=L.map(l=>({Data:fdata(l.data),Cliente:nomeCliPuro(l.cliente_id),Processo:byId(S.processos,l.processo_id)?.numero||'',Descrição:l.descricao,Situação:l.reembolsado?'Reembolsada':'A reembolsar',Valor:Number(l.valor)}));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Custas');
  XLSX.writeFile(wb, `custas_reembolsaveis_${CUF.de}_a_${CUF.ate}.xlsx`);
};
window.reembolsar = (cliId, lancId, ids) => {
  const alvo = ids ? ids.split(',').map(i=>byId(S.lanc,i)).filter(Boolean) : lancId ? [byId(S.lanc,lancId)] : lancE().filter(l=>l.tipo==='despesa'&&l.reembolsavel&&!l.reembolsado&&((l.cliente_id||'—')===cliId));
  const total = alvo.reduce((s,l)=>s+aReembolsar(l),0);
  const contas = contasE().filter(c=>c.tipo!=='cartao'&&c.ativo);
  const catR = catsE('receita').find(c=>/reembolso/i.test(c.nome));
  const cli1 = alvo.every(l=>l.cliente_id && l.cliente_id===alvo[0].cliente_id) ? alvo[0].cliente_id : null, cr = cli1 ? creditoCli(cli1) : 0;
  abrirModal(`<h3>Registrar reembolso · ${brl(total)}</h3>
  ${cr>0.004?`<div class="fgrid"><label class="f s2"><span>Como o cliente pagou</span><select id="rbModo"><option value="conta">Pagou agora (entrou na conta)</option><option value="credito" ${cr>=total-0.004?'selected':''}>Descontar do adiantamento de custas (saldo ${brl(cr)})</option></select></label></div>`:''}
  <p class="muted" id="rbTxt">Será lançada uma receita de reembolso e as custas serão marcadas como reembolsadas.</p>
  <div class="fgrid" id="rbContaW"><label class="f"><span>Conta que recebeu</span><select id="rbConta">${contas.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
  <label class="f"><span>Data</span><input type="date" id="rbData" value="${hoje()}"></label></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="rbOk">Confirmar</button></div>`);
  const pintaRb = () => { const cr2=$('#rbModo')?.value==='credito'; $('#rbContaW').classList.toggle('hidden',cr2);
    $('#rbTxt').innerHTML = cr2 ? (total>cr+0.004 ? `O adiantamento cobre só uma parte: <b>${brl(cr)}</b> saem dele e <b>${brl(total-cr)}</b> continuam a receber do cliente.` : `As custas ficam quitadas com o adiantamento do cliente. Não entra dinheiro de novo na conta; sobra de saldo: ${brl(cr-total)}.`) : 'Será lançada uma receita de reembolso e as custas serão marcadas como reembolsadas.'; };
  if($('#rbModo')){ $('#rbModo').onchange=pintaRb; pintaRb(); }
  $('#rbOk').onclick = async () => {
    const d=$('#rbData').value, cli=alvo[0].cliente_id;
    if($('#rbModo')?.value==='credito'){
      // usa o adiantamento custa por custa; a que ficar sem saldo suficiente sai em parte do adiantamento e o resto segue a receber
      let crR=Math.max(0,creditoCli(cli1)), usado=0;
      for(const l of alvo){ if(crR<=0.004) break; const rem=aReembolsar(l); if(rem<=0.004) continue;
        if(crR>=rem-0.004){ const u={reembolsado:true,devolvido_credito:true}; if(l.credito_usado!=null) u.credito_usado=null;
          await q(sb.from('lancamentos').update(u).eq('id',l.id)); Object.assign(l,u); crR-=rem; usado+=rem;
          const vinc=S.lanc.filter(x=>x.reembolso_de===l.id && !x.pago).map(x=>x.id); if(vinc.length){ await q(sb.from('lancamentos').delete().in('id',vinc)); S.lanc=S.lanc.filter(x=>!vinc.includes(x.id)); } }
        else { const u={credito_usado:Math.round((credUsado(l)+crR)*100)/100}; const r=await sb.from('lancamentos').update(u).eq('id',l.id);
          if(r.error){ toast(/credito_usado/.test(r.error.message||'')?'Para descontar só parte do adiantamento, rode antes a migração 56 no Supabase.':'Erro: '+r.error.message); break; }
          Object.assign(l,u); usado+=crR; crR=0; await sincReembolso(l); } }
      fecharModal(); toast(usado>=total-0.004?'Custas quitadas com o adiantamento do cliente.':`${brl(usado)} descontados do adiantamento; ${brl(total-usado)} continuam a receber.`); render(); return;
    }
    const vinc=S.lanc.filter(x=>x.reembolso_de && alvo.some(a=>a.id===x.reembolso_de) && !x.pago);
    if(vinc.length){ const u={pago:true,data_pagamento:d,conta_id:$('#rbConta').value||null}; await q(sb.from('lancamentos').update(u).in('id',vinc.map(x=>x.id))); vinc.forEach(x=>Object.assign(x,u)); }
    const semRec=alvo.filter(a=>!S.lanc.some(x=>x.reembolso_de===a.id)); const totalNovo=semRec.reduce((s,l)=>s+aReembolsar(l),0);
    if(!totalNovo){ await q(sb.from('lancamentos').update({reembolsado:true}).in('id',alvo.map(l=>l.id))); alvo.forEach(l=>l.reembolsado=true); fecharModal(); toast('Reembolso registrado.'); render(); return; }
    const rec = {escopo:'escritorio',tipo:'receita',descricao:'Reembolso de custas'+(cli?' · '+nomeCliPuro(cli):''),valor:totalNovo,data:d,vencimento:d,pago:true,data_pagamento:d,conta_id:$('#rbConta').value||null,categoria_id:catR?.id||null,cliente_id:cli};
    const ins = await q(sb.from('lancamentos').insert(rec).select());
    await q(sb.from('lancamentos').update({reembolsado:true}).in('id',alvo.map(l=>l.id)));
    alvo.forEach(l=>l.reembolsado=true); S.lanc=ins.concat(S.lanc);
    fecharModal(); toast('Reembolso registrado.'); render();
  };
};

/* ---------- SÓCIOS ---------- */
let socioPeriodo='mes';
VIEWS.socios = () => {
  const ano=S.mes.slice(0,4);
  const noPer = d => d && (socioPeriodo==='mes' ? ym(d)===S.mes : d.slice(0,4)===ano);
  const L = lancE().filter(l=>l.pago && l.tipo!=='transferencia' && !foraRes(l) && noPer(l.data_pagamento||l.data));
  const rec=L.filter(l=>l.tipo==='receita').reduce((s,l)=>s+Number(l.valor),0);
  const desp=L.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+Number(l.valor),0);
  const res=rec-desp, totPct=S.socios.reduce((s,x)=>s+Number(x.percentual),0);
  $('#view').innerHTML = `
  <div class="filters"><div class="seg"><button class="${socioPeriodo==='mes'?'on':''}" onclick="socioPeriodo='mes';VIEWS.socios()">Mês</button><button class="${socioPeriodo==='ano'?'on':''}" onclick="socioPeriodo='ano';VIEWS.socios()">Ano ${ano}</button></div><span class="grow"></span><button class="btn" onclick="formSocio()">+ Sócio</button></div>
  <div class="grid g3" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">Receitas recebidas</div><div class="val">${brl(rec)}</div></div>
    <div class="card kpi"><div class="lbl">Despesas pagas</div><div class="val">${brl(desp)}</div></div>
    <div class="card kpi"><div class="lbl">Resultado a distribuir</div><div class="val ${res<0?'neg':'pos'}">${brl(res)}</div><div class="sub">regime de caixa</div></div>
  </div>
  <div class="card"><h3>Divisão ${Math.abs(totPct-100)>0.01&&S.socios.length?`<span class="pill late">percentuais somam ${totPct}%</span>`:''}</h3>
  ${S.socios.map(s=>`<div class="list-item"><span class="grow"><b>${esc(s.nome)}</b> <span class="muted">${Number(s.percentual).toLocaleString('pt-BR')}%</span></span><b>${brl(res*s.percentual/100)}</b><button class="btn sm" onclick="formSocio('${s.id}')">Editar</button></div>`).join('') || '<div class="empty">Cadastre os sócios e seus percentuais.</div>'}</div>`;
};
window.formSocio = id => {
  const s = id?byId(S.socios,id):{nome:'',percentual:50};
  abrirModal(`<h3>${id?'Editar':'Novo'} sócio</h3><div class="fgrid"><label class="f"><span>Nome</span><input id="sNome" value="${esc(s.nome)}"></label><label class="f"><span>Percentual (%)</span><input id="sPct" type="number" step="0.01" value="${s.percentual}"></label></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="sDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="sOk">Salvar</button></div>`);
  $('#sOk').onclick = async()=>{ const row={nome:$('#sNome').value.trim(),percentual:Number($('#sPct').value)}; if(!row.nome){toast('Informe o nome.');return;}
    if(id){ await q(sb.from('socios').update(row).eq('id',id)); Object.assign(s,row);} else { const d=await q(sb.from('socios').insert(row).select()); S.socios.push(...d);} fecharModal(); render(); };
  if(id) $('#sDel').onclick=()=>confirmar('Excluir este sócio?',async()=>{ await q(sb.from('socios').delete().eq('id',id)); S.socios=S.socios.filter(x=>x.id!==id); render(); });
};

/* ---------- CLIENTES ---------- */
VIEWS.clientes = () => {
  const sum=a=>a.reduce((s,l)=>s+Number(l.valor),0);
  $('#view').innerHTML = `<div class="filters"><input id="cBusca" placeholder="Buscar cliente..." style="min-width:240px"><span class="grow"></span><button class="btn pri" onclick="formCliente()">+ Novo cliente</button></div>
  <div class="card" style="padding:0"><div class="tbl-wrap"><table><thead><tr><th>Cliente</th><th>Contato</th><th>Processos</th><th class="num">Recebido</th><th class="num">A receber</th><th></th></tr></thead><tbody id="cBody"></tbody></table></div></div>`;
  const pintar = () => {
    const b=($('#cBusca').value||'').toLowerCase();
    const C=S.clientes.filter(c=>c.nome.toLowerCase().includes(b)||(c.documento||'').includes(b));
    $('#cBody').innerHTML = C.map(c=>{ const H=S.lanc.filter(l=>l.cliente_id===c.id&&l.tipo==='receita'); const P=S.processos.filter(p=>p.cliente_id===c.id);
      return `<tr><td><b>${esc(c.nome)}</b>${c.documento?`<br><span class="muted">${esc(c.documento)}</span>`:''}</td><td>${esc(c.telefone||'')}${c.email?'<br>'+esc(c.email):''}</td><td>${P.map(p=>esc(p.numero||p.descricao)).join('<br>')||'<span class="muted">—</span>'}</td><td class="num">${brl(sum(H.filter(l=>l.pago)))}</td><td class="num">${brl(sum(H.filter(l=>!l.pago)))}</td><td class="num"><button class="btn sm" onclick="formCliente('${c.id}')">Editar</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">Nenhum cliente.</td></tr>';
  };
  $('#cBusca').oninput=pintar; pintar();
};
window.formCliente = id => {
  const c = id?byId(S.clientes,id):{nome:'',documento:'',telefone:'',email:'',obs:''};
  const P = id?S.processos.filter(p=>p.cliente_id===id):[];
  abrirModal(`<h3>${id?'Editar':'Novo'} cliente</h3>
  <div class="fgrid"><label class="f s2"><span>Nome</span><input id="cNome" value="${esc(c.nome)}"></label>
  <label class="f"><span>CPF / CNPJ</span><input id="cDoc" value="${esc(c.documento||'')}"></label>
  <label class="f"><span>Telefone</span><input id="cTel" value="${esc(c.telefone||'')}"></label>
  <label class="f s2"><span>E-mail</span><input id="cEmail" value="${esc(c.email||'')}"></label>
  <label class="f s2"><span>Processos (um por linha: número · descrição)</span><textarea id="cProc" rows="3">${P.map(p=>(p.numero||'')+(p.descricao?' · '+p.descricao:'')).join('\n')}</textarea></label>
  <label class="f s2"><span>Observações</span><textarea id="cObs" rows="2" data-rico>${esc(c.obs||'')}</textarea></label></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="cDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="cOk">Salvar</button></div>`);
  $('#cOk').onclick = async()=>{
    const row={nome:$('#cNome').value.trim(),documento:$('#cDoc').value.trim(),telefone:$('#cTel').value.trim(),email:$('#cEmail').value.trim(),obs:$('#cObs').value.trim()};
    if(!row.nome){toast('Informe o nome.');return;}
    if(row.documento && tipoDoc(row.documento)==='invalido'){ toast('CPF/CNPJ inválido: confira o número.'); return; }
    const dupDoc=clienteComDoc(S.clientes,row.documento,id); if(dupDoc){ toast('Já existe cliente cadastrado com este CPF/CNPJ: '+dupDoc.nome); return; }
    let cid=id;
    if(id){ await q(sb.from('clientes').update(row).eq('id',id)); Object.assign(c,row);} else { const d=await q(sb.from('clientes').insert(row).select()); S.clientes.push(d[0]); cid=d[0].id; }
    // sincroniza processos: mantém os que continuam, cria novos, remove os apagados
    const linhas=$('#cProc').value.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{ const [n,...r]=s.split('·'); return {numero:n.trim(),descricao:r.join('·').trim()||null}; });
    const manter=[]; const novos=[];
    linhas.forEach(li=>{ const ex=P.find(p=>p.numero===li.numero); if(ex){ manter.push(ex.id); if(ex.descricao!==li.descricao){ sb.from('processos').update({descricao:li.descricao}).eq('id',ex.id).then(()=>{}); ex.descricao=li.descricao; } } else novos.push({...li,cliente_id:cid}); });
    const remover=P.filter(p=>!manter.includes(p.id)).map(p=>p.id);
    if(remover.length){ await q(sb.from('processos').delete().in('id',remover)); S.processos=S.processos.filter(p=>!remover.includes(p.id)); }
    const repetidos=novos.filter(n=>processoComNumero(S.processos,n.numero,null)); if(repetidos.length){ toast('Já cadastrado, não incluído: '+repetidos.map(n=>n.numero).join(', ')); }
    const incluir=novos.filter(n=>!repetidos.includes(n));
    if(incluir.length){ const d=await q(sb.from('processos').insert(incluir).select()); S.processos.push(...d); }
    S.clientes.sort((a,b)=>a.nome.localeCompare(b.nome)); fecharModal(); render();
  };
  if(id) $('#cDel').onclick=()=>confirmar('Excluir este cliente e seus processos? Os lançamentos continuam, sem o vínculo.',async()=>{ await q(sb.from('clientes').delete().eq('id',id)); S.clientes=S.clientes.filter(x=>x.id!==id); S.processos=S.processos.filter(p=>p.cliente_id!==id); S.lanc.forEach(l=>{ if(l.cliente_id===id){l.cliente_id=null;l.processo_id=null;} }); render(); });
};

/* ---------- FAVORECIDOS ---------- */
// favorecidos: etiquetas automáticas (pelos lançamentos) e, no Pessoal, a situação de quem é "outra pessoa" (deve / crédito)
let FAVF = 'todos';
window.cadastrarFavNome = async nome => { const d=await q(sb.from('favorecidos').insert({escopo:S.escopo,nome}).select()); S.favorecidos.push(...d); toast('Cadastrado.'); render(); };
VIEWS.favorecidos = () => {
  const sum=a=>a.reduce((s,l)=>s+Number(l.valor),0), pes=S.escopo==='pessoal';
  // outras pessoas (só no Pessoal): agrupa pelo nome sem acento/maiúscula
  const OP={};
  if(pes){ const dv=idsDevolvidos();
    S.lanc.filter(l=>deTerceiro(l)||ehAdiant(l)).forEach(l=>{ const k=normNome(l.terceiro), o=OP[k]||(OP[k]={nomes:{},deve:0,cred:0}); o.nomes[l.terceiro.trim()]=(o.nomes[l.terceiro.trim()]||0)+1;
      if(deTerceiro(l) && !dv.has(l.id) && l.data<=hoje()) o.deve+=Number(l.valor); });
    Object.values(OP).forEach(o=>{ o.cred=Math.max(0,creditoDe(Object.keys(o.nomes)[0])); o.nome=Object.entries(o.nomes).sort((a,b)=>b[1]-a[1])[0][0]; }); }
  const etq = {pago:'<span class="pill neu" style="font-size:11px;padding:1px 7px">Despesa</span>', recebo:'<span class="pill ok" style="font-size:11px;padding:1px 7px">Receita</span>', ambos:'<span class="pill neu" style="font-size:11px;padding:1px 7px">Misto</span>', outra:'<span class="pill" style="font-size:11px;padding:1px 7px;background:#efe7ff;color:#5b3cc4">👤 Outra pessoa</span>'};
  const situacaoOP = o => !o ? '' : `${o.deve>0.004?`<b class="neg">deve ${brl(o.deve)}</b>`:''}${o.deve>0.004&&o.cred>0.004?'<br>':''}${o.cred>0.004?`<b style="color:#1a7f37">crédito ${brl(o.cred)}</b>`:''}${o.deve<=0.004&&o.cred<=0.004?'<span class="pill ok">em dia</span>':''}${o.deve>0.004?`<br><button class="btn sm" style="margin-top:4px" onclick="registrarDevolucao(null,${jsArg(o.nome)})">↩ Devolveu</button>`:''}`;
  const linhas = () => {
    const usados=new Set();
    const rows = favsE().map(f=>{ const L=S.lanc.filter(l=>l.favorecido_id===f.id), d=L.some(l=>l.tipo==='despesa'), r=L.some(l=>l.tipo==='receita'), o=pes?OP[normNome(f.nome)]:null; if(o) usados.add(normNome(f.nome));
      return {f, L, tags:[d&&r?'ambos':d?'pago':r?'recebo':null, o?'outra':null].filter(Boolean), o}; });
    if(pes) Object.entries(OP).filter(([k])=>!usados.has(k)).forEach(([k,o])=>rows.push({f:null, nome:o.nome, L:[], tags:['outra'], o}));
    return rows;
  };
  const seg = (v,t) => `<button class="${FAVF===v?'on':''}" onclick="FAVF='${v}';VIEWS.favorecidos()">${t}</button>`;
  $('#view').innerHTML = `<div class="filters"><div class="seg">${seg('todos','Todos')}${seg('pago','Despesa')}${seg('recebo','Receita')}${seg('ambos','Misto')}${pes?seg('outra','Outras pessoas'):''}</div><input id="fvBusca" placeholder="Buscar nome, documento ou descrição dos lançamentos..." style="min-width:320px"><span class="grow"></span><button class="btn pri" onclick="formFav()">+ Novo favorecido</button></div>
  <div class="card" style="padding:0"><div class="tbl-wrap"><table><thead><tr><th>Nome</th><th>Contato</th><th>Chave Pix</th><th class="num">Pago a ele</th><th class="num">Recebido dele</th><th class="num">Em aberto</th>${pes?'<th class="num">Outras pessoas</th>':''}<th></th></tr></thead><tbody id="fvBody"></tbody></table></div></div>
  ${pes?'<p class="muted" style="font-size:12px;margin-top:8px">"Outras pessoas": quem é responsável por despesas que não são suas ou te passou dinheiro para pagar contas dele. A ligação com o cadastro é pelo nome.</p>':''}`;
  // busca: nome, CPF/CNPJ, telefone, Pix, observações e também a descrição dos lançamentos ligados a ele
  const descDe = L => L.map(l=>l.descricao+' '+textoPuro(l.obs)), dosTerc = nome => S.lanc.filter(l=>l.terceiro && normNome(l.terceiro)===normNome(nome));
  const textoBusca = x => x.f ? [x.f.nome,x.f.documento,x.f.telefone,x.f.chave_pix,textoPuro(x.f.obs),...descDe(x.L),...(x.o?descDe(dosTerc(x.f.nome)):[])].join(' ')
    : [x.nome,...descDe(dosTerc(x.nome))].join(' ');
  const pintar=()=>{ const b=normNome($('#fvBusca').value);
    const R=linhas().filter(x=>!b || normNome(textoBusca(x)).includes(b)).filter(x=>FAVF==='todos' || (FAVF==='outra'||FAVF==='ambos'?x.tags.includes(FAVF):x.tags.includes(FAVF)||x.tags.includes('ambos')))
      .sort((a,c)=>FAVF==='outra'?((c.o?.deve||0)-(a.o?.deve||0)):normNome(a.f?a.f.nome:a.nome).localeCompare(normNome(c.f?c.f.nome:c.nome)));
    $('#fvBody').innerHTML = R.map(({f,L,tags,o,nome})=>{ const et=tags.map(t=>etq[t]).join(' ');
      if(!f) return `<tr><td><b>${esc(nome)}</b> ${et}<br><span class="muted">não cadastrado</span></td><td></td><td></td><td></td><td></td><td></td><td class="num">${situacaoOP(o)}</td><td class="num"><button class="btn sm" onclick="relLimpar('rel');FILTROS.rel.terc=[${jsArg(nome)}];FILTROS.rel.preset='tudo';S.view='relatorios';render()">Extrato</button> <button class="btn sm" onclick="cadastrarFavNome(${jsArg(nome)})">Cadastrar</button></td></tr>`;
      return `<tr><td><b>${esc(f.nome)}</b> ${et}${f.documento?`<br><span class="muted">${esc(f.documento)}</span>`:''}</td><td>${esc(f.telefone||'')}</td><td>${esc(f.chave_pix||'')}</td><td class="num">${brl(sum(L.filter(l=>l.tipo==='despesa'&&l.pago)))}</td><td class="num">${brl(sum(L.filter(l=>l.tipo==='receita'&&l.pago)))}</td><td class="num">${brl(sum(L.filter(l=>!l.pago&&l.tipo!=='transferencia')))}</td>${pes?`<td class="num">${situacaoOP(o)}</td>`:''}<td class="num">${o?`<button class="btn sm" onclick="relLimpar('rel');FILTROS.rel.terc=Object.keys(${esc(JSON.stringify(o.nomes))});FILTROS.rel.preset='tudo';S.view='relatorios';render()" title="Despesas, devoluções e créditos desta pessoa">Extrato</button> `:''}<button class="btn sm" onclick="relLimpar('lanc');LF.favs=['${f.id}'];LF.preset='tudo';S.view='lancamentos';render()">Lançamentos</button> <button class="btn sm" onclick="formFav('${f.id}')">Editar</button></td></tr>`; }).join('')
      || `<tr><td colspan="${pes?8:7}" class="empty">${b?'Nada encontrado com essa busca.':FAVF==='todos'?'Nenhum favorecido. Eles também são cadastrados automaticamente ao digitar um nome novo no lançamento.':'Ninguém nesta etiqueta.'}</td></tr>`; };
  $('#fvBusca').oninput=pintar; pintar();
};
window.formFav = id => {
  const f = id?byId(S.favorecidos,id):{nome:'',documento:'',telefone:'',chave_pix:'',obs:''};
  abrirModal(`<h3>${id?'Editar':'Novo'} favorecido</h3>
  <div class="fgrid"><label class="f s2"><span>Nome</span><input id="fvNome" value="${esc(f.nome)}"></label>
  <label class="f"><span>CPF / CNPJ</span><input id="fvDoc" value="${esc(f.documento||'')}"></label>
  <label class="f"><span>Telefone</span><input id="fvTel" value="${esc(f.telefone||'')}"></label>
  <label class="f s2"><span>Chave Pix / dados bancários</span><input id="fvPix" value="${esc(f.chave_pix||'')}"></label>
  <label class="f s2"><span>Observações</span><textarea id="fvObs" rows="2" data-rico>${esc(f.obs||'')}</textarea></label></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="fvDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="fvOk">Salvar</button></div>`);
  $('#fvOk').onclick=async()=>{ const row={escopo:S.escopo,nome:$('#fvNome').value.trim(),documento:$('#fvDoc').value.trim()||null,telefone:$('#fvTel').value.trim()||null,chave_pix:$('#fvPix').value.trim()||null,obs:$('#fvObs').value.trim()||null};
    if(!row.nome){toast('Informe o nome.');return;}
    if(id){ await q(sb.from('favorecidos').update(row).eq('id',id)); Object.assign(f,row);} else { const d=await q(sb.from('favorecidos').insert(row).select()); S.favorecidos.push(...d);} fecharModal(); render(); };
  if(id) $('#fvDel').onclick=()=>confirmar('Excluir este favorecido? Os lançamentos continuam, sem o vínculo.',async()=>{ await q(sb.from('favorecidos').delete().eq('id',id)); S.favorecidos=S.favorecidos.filter(x=>x.id!==id); S.lanc.forEach(l=>{ if(l.favorecido_id===id) l.favorecido_id=null; }); render(); });
};

/* ---------- RELATÓRIOS ---------- */
const novoFiltro = (extra={}) => Object.assign({ preset:'mes', de:'', ate:'', regime:'vencimento', escopo:'atual', tipo:'', sit:'', cats:[], contas:[], favs:[], clis:[], procs:[], nat:'', busca:'', vmin:'', vmax:'', parc:'', nf:'', agrupar:'categoria', transf:false, ordem:'data', semCartao:false, terc:[] }, extra);
const FILTRO_PADRAO = {rel:{}, lanc:{transf:true, ordem:'data_desc'}, pend:{preset:'tudo', regime:'vencimento', sit:'aberto', ordem:'data'}};
const RF = novoFiltro();
const LF = novoFiltro(FILTRO_PADRAO.lanc);
LF.semCartao = lsGet('fbb_lanc_sem_cartao','0')==='1'; // caixinha "Ocultar compras no cartão" fica lembrada no aparelho
const PDF = novoFiltro(FILTRO_PADRAO.pend);
const FILTROS = {rel:RF, lanc:LF, pend:PDF};
const VIEW_DO = {rel:'relatorios', lanc:'lancamentos', pend:'pendentes'};
FILTROS.hon = HF; VIEW_DO.hon = 'honorarios'; FILTROS.custas = CUF; VIEW_DO.custas = 'custas';
function nFiltros(ctx){ const F=FILTROS[ctx], P=novoFiltro(FILTRO_PADRAO[ctx]); let n=0;
  ['vmin','vmax'].forEach(k=>{ if(F[k]!==P[k]) n++; }); // a busca fica fora da caixa de filtros
  ['tipo','sit','nat','parc','nf'].forEach(k=>{ if(JSON.stringify(arrF(F[k]).slice().sort())!==JSON.stringify(arrF(P[k]).slice().sort())) n++; });
  ['cats','contas','favs','clis','procs','terc'].forEach(k=>{ if((F[k]||[]).length) n++; });
  if(F.escopo!=='atual') n++; if(F.preset!==P.preset) n++; return n; }
function periodoPreset(p, F=RF){
  const h=hoje(), m=S.mes, y=m.slice(0,4), fimMes=x=>{ const [a,b]=x.split('-').map(Number); return x+'-'+String(new Date(a,b,0).getDate()).padStart(2,'0'); };
  switch(p){
    case 'mes': return [m+'-01', fimMes(m)];
    case 'mesant': { const a=ym(addMeses(m+'-01',-1)); return [a+'-01', fimMes(a)]; }
    case 'tri': { const q=Math.floor((+m.slice(5)-1)/3)*3+1, ini=y+'-'+String(q).padStart(2,'0'); return [ini+'-01', fimMes(ym(addMeses(ini+'-01',2)))]; }
    case 'sem': { const ini=+m.slice(5)<=6?y+'-01':y+'-07'; return [ini+'-01', fimMes(ym(addMeses(ini+'-01',5)))]; }
    case 'ano': return [y+'-01-01', y+'-12-31'];
    case '12m': return [ym(addMeses(m+'-01',-11))+'-01', fimMes(m)];
    case 'tudo': return ['2000-01-01','2100-12-31'];
    default: return [F.de||m+'-01', F.ate||fimMes(m)];
  }
}
// filtros de várias escolhas: valem como lista (um valor antigo, em texto, vira lista de um item)
const arrF = v => Array.isArray(v) ? v : (v ? [v] : []);
const SITF = {pago:l=>l.pago, aberto:l=>!l.pago, vencido:l=>!l.pago&&(l.vencimento||l.data)<hoje(),
  acrescimo:l=>l.pago && l.valor_original!=null && Number(l.valor)>Number(l.valor_original), desconto:l=>l.pago && l.valor_original!=null && Number(l.valor)<Number(l.valor_original)};
const TIPOF = {receita:'Receitas', despesa:'Despesas', transferencia:'Transferências'};
const SIT = {pago:'Pagos / recebidos', aberto:'Em aberto', vencido:'Vencidos', acrescimo:'Pagos com acréscimo', desconto:'Pagos a menor'};
const AGR = {categoria:'Categoria', favorecido:'Favorecido / pagador', cliente:'Cliente', conta:'Conta', mes:'Mês', tipo:'Tipo', situacao:'Situação', natureza:'Natureza do honorário', escopo:'Pessoal x Escritório', dre:'DRE (receitas e despesas por categoria)'};
function relDados(RF=FILTROS.rel){
  const [de,ate]=periodoPreset(RF.preset, RF); RF.de=de; RF.ate=ate;
  const ref = l => RF.regime==='caixa' ? (l.pago?(l.data_pagamento||l.data):null) : RF.regime==='vencimento' ? (l.vencimento||l.data) : l.data;
  const escs = RF.escopo==='ambos' ? ['pessoal','escritorio'] : [S.escopo];
  let L = S.lanc.filter(l=>escs.includes(l.escopo) || (entreAreas(l) && escs.includes(escConta(l.conta_destino_id))));
  if(!RF.transf) L=L.filter(l=>l.tipo!=='transferencia');
  if(RF.semCartao) L=L.filter(l=>!ehCompraCartao(l));
  // relatórios: despesas de outras pessoas e custas reembolsáveis seguem a caixinha (a lista de lançamentos e os pendentes mostram tudo)
  // categorias que não contam no resultado ficam de fora, salvo se a própria categoria for escolhida no filtro
  if(RF===FILTROS.rel) L=L.filter(l=>!foraRes(l) || (RF.cats||[]).includes(l.categoria_id));
  const tercSel=RF.terc||[];
  if(tercSel.length) L=L.filter(l=>l.escopo==='pessoal' && l.terceiro && tercSel.includes(l.terceiro.trim()));
  else if(RF===FILTROS.rel && !inclTerc()) L=L.filter(l=>!ehDeTerc(l));
  L = L.filter(l=>{ const d=ref(l); return d && d>=de && d<=ate; });
  { const t=arrF(RF.tipo); if(t.length) L=L.filter(l=>t.includes(l.tipo)); }
  { const st=arrF(RF.sit).filter(x=>SITF[x]); if(st.length) L=L.filter(l=>st.some(x=>SITF[x](l))); }
  if(RF.cats.length) L=L.filter(l=>RF.cats.includes(l.categoria_id||'∅'));
  if(RF.contas.length) L=L.filter(l=>RF.contas.includes(l.conta_id||'∅')||RF.contas.includes(l.conta_destino_id));
  if(RF.favs.length) L=L.filter(l=>RF.favs.includes(l.favorecido_id||'∅'));
  if(RF.clis.length) L=L.filter(l=>RF.clis.includes(l.cliente_id||'∅'));
  { const nt=arrF(RF.nat); if(nt.length) L=L.filter(l=>nt.some(n=>n==='∅' ? !l.natureza_honorario : l.natureza_honorario===n)); }
  if(RF.procs.length) L=L.filter(l=>RF.procs.includes(l.processo_id||'∅'));
  if(RF.vmin!=='') L=L.filter(l=>Number(l.valor)>=Number(RF.vmin));
  if(RF.vmax!=='') L=L.filter(l=>Number(l.valor)<=Number(RF.vmax));
  { const pc=arrF(RF.parc); if(pc.length===1) L=L.filter(l=>pc[0]==='sim' ? l.total_parcelas>1 : !(l.total_parcelas>1)); }
  if(arrF(RF.nf).includes('pend')) L=L.filter(nfPendente);
  if(RF.busca){ const b=normNome(RF.busca); L=L.filter(l=>normNome(l.descricao+' '+textoPuro(l.obs)+' '+nomeFav(l.favorecido_id)+' '+nomeCli(l.cliente_id)+' '+(byId(S.processos,l.processo_id)?.numero||'')+' '+(l.categoria_id?nomeCat(l.categoria_id):'')+' '+nomeConta(l.conta_id)+' '+(l.terceiro||'')+' '+(l.numero_contrato||'')+' '+(l.nf_numero||'')+' '+brl(l.valor)).includes(b)); }
  const o = RF.ordem;
  L.sort((a,b)=> o==='valor' ? Number(b.valor)-Number(a.valor) : o==='desc' ? a.descricao.localeCompare(b.descricao) : o==='data_desc' ? (ref(b)||'').localeCompare(ref(a)||'') : (ref(a)||'').localeCompare(ref(b)||''));
  return {L, ref, de, ate, escs};
}
function chaveGrupo(l, ref){
  switch(RF.agrupar){
    case 'favorecido': return [l.favorecido_id||'∅', nomeFav(l.favorecido_id)||'Sem favorecido'];
    case 'cliente': return [l.cliente_id||'∅', nomeCli(l.cliente_id)||'Sem cliente'];
    case 'conta': return [l.conta_id||'∅', nomeConta(l.conta_id)||'Sem conta'];
    case 'mes': { const m=ym(ref(l)); return [m, MESES[+m.slice(5)-1]+' '+m.slice(0,4)]; }
    case 'tipo': return [l.tipo, {receita:'Receitas',despesa:'Despesas',transferencia:'Transferências'}[l.tipo]];
    case 'situacao': { const s=statusL(l); return [s.t, s.t]; }
    case 'natureza': return [l.natureza_honorario||'∅', NAT[l.natureza_honorario]||'Não é honorário'];
    case 'escopo': return [l.escopo, l.escopo==='pessoal'?'Pessoal':'Escritório'];
    default: return [l.categoria_id||'∅', l.tipo==='transferencia'?'Transferências':nomeCat(l.categoria_id)];
  }
}
function multiSel(key, rotulo, opts, ctx='rel'){
  const sel=arrF(FILTROS[ctx][key]);
  return `<details class="ms"><summary>${rotulo}${sel.length?` <b>(${sel.length})</b>`:''}</summary><div class="ms-box">
    <input placeholder="Filtrar..." oninput="this.parentElement.querySelectorAll('label').forEach(x=>x.style.display=x.textContent.toLowerCase().includes(this.value.toLowerCase())?'':'none')">
    ${opts.map(([v,t])=>`<label><input type="checkbox" value="${v}" ${sel.includes(v)?'checked':''} onchange="msToggle('${ctx}','${key}','${v}',this.checked)"> ${esc(t)}</label>`).join('')}
    ${sel.length?`<button class="btn sm" style="margin-top:6px" onclick="FILTROS['${ctx}']['${key}']=[];VIEWS[VIEW_DO['${ctx}']]()">Limpar</button>`:''}</div></details>`;
}
window.msToggle=(ctx,k,v,on)=>{ const F=FILTROS[ctx], a=arrF(F[k]); F[k]=on?[...new Set([...a,v])]:a.filter(x=>x!==v); relAtualizar(ctx); };
let relTimer; function relAtualizar(ctx='rel'){ clearTimeout(relTimer); relTimer=setTimeout(()=>{
  const abertos=[...document.querySelectorAll('details.ms')].map(d=>d.open), foco=document.activeElement, fid=foco?.dataset?.fid, pos=foco?.selectionStart;
  if(['mes','mesant','tri','sem','ano','12m'].includes(FILTROS[ctx].preset)===$('#periodoBox').classList.contains('hidden')) render(); else VIEWS[VIEW_DO[ctx]]();
  document.querySelectorAll('details.ms').forEach((d,i)=>{ if(abertos[i]) d.open=true; });
  if(fid){ const n=document.querySelector(`[data-fid="${fid}"]`); if(n){ n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} } }
},250); }
window.relSet=(k,v,ctx='rel')=>{ const F=FILTROS[ctx]; F[k]=v; if(k==='de'||k==='ate') F.preset='pers'; relAtualizar(ctx); };
window.relDrill=(k)=>{
  const map={categoria:'cats',favorecido:'favs',cliente:'clis',conta:'contas'}[RF.agrupar];
  if(map){ RF[map]=[k]; }
  else if(RF.agrupar==='mes'){ const [a,b]=k.split('-').map(Number); RF.preset='pers'; RF.de=k+'-01'; RF.ate=k+'-'+String(new Date(a,b,0).getDate()).padStart(2,'0'); }
  else if(RF.agrupar==='tipo'){ RF.tipo=k; }
  else if(RF.agrupar==='natureza'){ RF.nat=k; }
  else if(RF.agrupar==='escopo'){ RF.escopo='atual'; S.escopo=k; lsSet('fbb_escopo',k); }
  render(); document.getElementById('relDet')?.scrollIntoView({behavior:'smooth'});
};
function relResumoTexto(de,ate,RF=FILTROS.rel){
  const p=[`Período ${fdata(de)} a ${fdata(ate)}`, `regime de ${RF.regime==='caixa'?'caixa (data do pagamento)':RF.regime==='vencimento'?'vencimento':'competência'}`, RF.escopo==='ambos'?'Pessoal + Escritório':(S.escopo==='pessoal'?'Pessoal':'Escritório')];
  if(arrF(RF.tipo).length) p.push('tipo: '+arrF(RF.tipo).map(t=>TIPOF[t]||t).join(', ').toLowerCase());
  if(arrF(RF.sit).length) p.push('situação: '+arrF(RF.sit).map(x=>SIT[x]||x).join(', ').toLowerCase());
  if(RF.cats.length) p.push('categorias: '+RF.cats.map(c=>c==='∅'?'sem categoria':nomeCat(c)).join(', '));
  if(RF.favs.length) p.push('favorecidos: '+RF.favs.map(c=>c==='∅'?'sem favorecido':nomeFav(c)).join(', '));
  if(RF.clis.length) p.push('clientes: '+RF.clis.map(c=>c==='∅'?'sem cliente':nomeCli(c)).join(', '));
  if(RF.contas.length) p.push('contas: '+RF.contas.map(c=>c==='∅'?'sem conta':nomeConta(c)).join(', '));
  if(arrF(RF.nat).length) p.push('honorário: '+arrF(RF.nat).map(n=>NAT[n]||'não é honorário').join(', ').toLowerCase());
  if(RF.procs.length) p.push('processos: '+RF.procs.map(c=>c==='∅'?'sem processo':(byId(S.processos,c)?.numero||'processo')).join(', '));
  if(RF.vmin!==''||RF.vmax!=='') p.push('valor '+(RF.vmin!==''?'a partir de '+brl(RF.vmin):'')+(RF.vmin!==''&&RF.vmax!==''?' e ':'')+(RF.vmax!==''?'até '+brl(RF.vmax):''));
  if(arrF(RF.parc).length===1) p.push(arrF(RF.parc)[0]==='sim'?'só parcelados':'só à vista');
  if(arrF(RF.nf).includes('pend')) p.push('só com NF pendente');
  if((RF.terc||[]).length) p.push('responsável: '+RF.terc.join(', '));
  else if(RF===FILTROS.rel) p.push(inclTerc()?'com despesas de terceiros':'sem despesas de terceiros');
  if(RF.busca) p.push(`busca "${RF.busca}"`);
  return p.join(' · ');
}
function painelFiltros(ctx){
  const RF=FILTROS[ctx]; const de=RF.de, ate=RF.ate; const escs = RF.escopo==='ambos' ? ['pessoal','escritorio'] : [S.escopo];
  const ambos = RF.escopo==='ambos', temEsc = escs.includes('escritorio');
  const catsOpt = S.categorias.filter(c=>escs.includes(c.escopo)).sort((a,b)=>a.tipo.localeCompare(b.tipo)||a.nome.localeCompare(b.nome)).map(c=>[c.id,(c.tipo==='receita'?'↑ ':'↓ ')+c.nome+(ambos?` (${c.escopo==='pessoal'?'P':'E'})`:'')]).concat([['∅','Sem categoria']]);
  const contasOpt = S.contas.filter(c=>escs.includes(c.escopo)).map(c=>[c.id,c.nome]).concat([['∅','Sem conta']]);
  const favsOpt = S.favorecidos.filter(c=>escs.includes(c.escopo)).sort((a,b)=>a.nome.localeCompare(b.nome)).map(c=>[c.id,c.nome]).concat([['∅','Sem favorecido']]);
  const clisOpt = S.clientes.map(c=>[c.id,nomeCliExib(c)]).concat([['∅','Sem cliente']]);
  const procsOpt = S.processos.map(p=>[p.id,(p.numero||'sem número')+' · '+nomeCli(p.cliente_id)]).sort((a,b)=>a[1].localeCompare(b[1])).concat([['∅','Sem processo']]);
  const pend = ctx==='pend';
  return caixaFiltros(ctx, `  <div class="card no-print" style="margin-bottom:14px">
    <div class="filters" style="margin-bottom:8px">
      <select onchange="relSet('preset',this.value,'${ctx}')">${[['mes','Mês selecionado'],['mesant','Mês anterior'],['tri','Trimestre'],['sem','Semestre'],['ano','Ano'],['12m','Últimos 12 meses'],['tudo','Todo o período'],['pers','Personalizado']].map(([v,t])=>`<option value="${v}" ${RF.preset===v?'selected':''}>${t}</option>`).join('')}</select>
      <input type="date" value="${de}" onchange="relSet('de',this.value,'${ctx}')" title="De"> <span class="muted">a</span> <input type="date" value="${ate}" onchange="relSet('ate',this.value,'${ctx}')" title="Até">
      <select onchange="relSet('regime',this.value,'${ctx}')" title="Qual data conta"><option value="vencimento" ${RF.regime==='vencimento'?'selected':''}>Pelo vencimento</option><option value="competencia" ${RF.regime==='competencia'?'selected':''}>Pela data (competência)</option><option value="caixa" ${RF.regime==='caixa'?'selected':''}>Pelo pagamento (caixa)</option></select>
      <select onchange="relSet('escopo',this.value,'${ctx}')"><option value="atual" ${RF.escopo==='atual'?'selected':''}>Só ${S.escopo==='pessoal'?'Pessoal':'Escritório'}</option><option value="ambos" ${ambos?'selected':''}>Pessoal + Escritório</option></select>
    </div>
    <div class="filters" style="margin-bottom:8px">
      ${multiSel('tipo','Tipo',Object.entries(TIPOF),ctx)}
      ${multiSel('sit','Situação',Object.entries(SIT).filter(([v])=>!pend||['aberto','vencido'].includes(v)),ctx)}
      ${multiSel('cats','Categorias',catsOpt,ctx)}
      ${multiSel('favs','Favorecidos / pagadores',favsOpt,ctx)}
      ${multiSel('contas','Contas',contasOpt,ctx)}
      ${temEsc?multiSel('clis','Clientes',clisOpt,ctx):''}
      ${temEsc?multiSel('nat','Honorários',Object.entries(NAT).map(([v,t])=>[v,'Honorário '+t.toLowerCase()]).concat([['∅','Não é honorário']]),ctx):''}
      ${temEsc?multiSel('procs','Processos',procsOpt,ctx):''}
      <span class="muted">Valor de</span><input type="number" step="0.01" min="0" data-fid="vmin-${ctx}" value="${RF.vmin}" placeholder="mín." style="width:95px" onchange="relSet('vmin',this.value,'${ctx}')"><span class="muted">a</span><input type="number" step="0.01" min="0" data-fid="vmax-${ctx}" value="${RF.vmax}" placeholder="máx." style="width:95px" onchange="relSet('vmax',this.value,'${ctx}')">
      ${(()=>{ const ns=[...new Set(S.lanc.filter(l=>escs.includes('pessoal')&&(deTerceiro(l)||ehAdiant(l))).map(l=>l.terceiro.trim()))].sort(); return ns.length?multiSel('terc','Responsável (outras pessoas)',ns.map(n=>[n,n]),ctx):''; })()}
      ${multiSel('parc','Parcelamento',[['sim','Parcelados'],['nao','À vista']],ctx)}
      ${temEsc?multiSel('nf','Nota fiscal',[['pend','Só NF pendente']],ctx):''}
      ${pend?'':`<label class="chk" style="margin:0"><input type="checkbox" ${RF.transf?'checked':''} onchange="relSet('transf',this.checked,'${ctx}')"> Incluir transferências</label>`}
      ${ctx==='rel'?`<label class="chk" style="margin:0"><input type="checkbox" ${inclTerc()?'checked':''} onchange="setInclTerc(this.checked)"> ${rotuloTerc(escs)}</label>`:''}
    </div>
    <div class="filters" style="margin-bottom:0">
      ${ctx==='rel'?`<span class="muted">Agrupar por</span>
      <select onchange="relSet('agrupar',this.value,'rel')">${Object.entries(AGR).filter(([k])=>temEsc||!['cliente','natureza'].includes(k)).filter(([k])=>ambos||k!=='escopo').map(([v,t])=>`<option value="${v}" ${RF.agrupar===v?'selected':''}>${t}</option>`).join('')}</select>`:`<span class="muted">Ordenar</span>
      <select onchange="relSet('ordem',this.value,'${ctx}')"><option value="data_desc" ${RF.ordem==='data_desc'?'selected':''}>Mais recentes primeiro</option><option value="data" ${RF.ordem==='data'?'selected':''}>Mais antigos primeiro</option><option value="valor" ${RF.ordem==='valor'?'selected':''}>Maior valor</option><option value="desc" ${RF.ordem==='desc'?'selected':''}>Descrição (A-Z)</option></select>`}
      <span class="grow"></span>
      <button class="btn" onclick="relLimpar('${ctx}')">Limpar filtros</button>
      <button class="btn" onclick="exportarRelatorio('${ctx}')">Exportar Excel</button>
      <button class="btn" onclick="window.print()">PDF / imprimir</button>
    </div>
  </div>`, nFiltros(ctx), `<input data-fid="busca-${ctx}" placeholder="Buscar descrição, favorecido, categoria, valor, nº do processo..." value="${esc(RF.busca)}" oninput="FILTROS['${ctx}'].busca=this.value;relAtualizar('${ctx}')" style="flex:1;min-width:220px;max-width:520px">`) + `
  <p class="muted" style="margin:0 0 12px;font-size:12.5px">${esc(relResumoTexto(de,ate,RF))}</p>`;
}
VIEWS.relatorios = () => {
  const {L, ref, de, ate, escs} = relDados();
  const sum=a=>a.reduce((s,l)=>s+Number(l.valor),0);
  const rec=L.filter(l=>l.tipo==='receita'), desp=L.filter(l=>l.tipo==='despesa');
  const tR=sum(rec), tD=sum(desp);
  const aberto=L.filter(l=>!l.pago&&l.tipo!=='transferencia'), venc=aberto.filter(l=>(l.vencimento||l.data)<hoje());
  const acr=desp.filter(l=>l.pago&&l.valor_original!=null&&Number(l.valor)>Number(l.valor_original)).reduce((s,l)=>s+Number(l.valor)-Number(l.valor_original),0);
  const desc=L.filter(l=>l.pago&&l.valor_original!=null&&Number(l.valor)<Number(l.valor_original)).reduce((s,l)=>s+Number(l.valor_original)-Number(l.valor),0);
  const ambos = RF.escopo==='ambos';
  const catsOpt = S.categorias.filter(c=>escs.includes(c.escopo)).sort((a,b)=>a.tipo.localeCompare(b.tipo)||a.nome.localeCompare(b.nome)).map(c=>[c.id,(c.tipo==='receita'?'↑ ':'↓ ')+c.nome+(ambos?` (${c.escopo==='pessoal'?'P':'E'})`:'')]).concat([['∅','Sem categoria']]);
  const contasOpt = S.contas.filter(c=>escs.includes(c.escopo)).map(c=>[c.id,c.nome]).concat([['∅','Sem conta']]);
  const favsOpt = S.favorecidos.filter(c=>escs.includes(c.escopo)).sort((a,b)=>a.nome.localeCompare(b.nome)).map(c=>[c.id,c.nome]).concat([['∅','Sem favorecido']]);
  const clisOpt = S.clientes.map(c=>[c.id,nomeCliExib(c)]).concat([['∅','Sem cliente']]);
  const temEsc = escs.includes('escritorio');

  // agrupamento
  const grupos={}; L.forEach(l=>{ const [k,n]=chaveGrupo(l,ref); const g=grupos[k]=grupos[k]||{k,n,q:0,r:0,d:0,ab:0}; g.q++; if(l.tipo==='receita') g.r+=Number(l.valor); else if(l.tipo==='despesa') g.d+=Number(l.valor); if(!l.pago&&l.tipo!=='transferencia') g.ab+=Number(l.valor); });
  let G=Object.values(grupos); G.sort(RF.agrupar==='mes'?(a,b)=>a.k.localeCompare(b.k):(a,b)=>(b.r+b.d)-(a.r+a.d));
  const tabAgr = RF.agrupar==='dre' ? relDRE(L,tR,tD) : `<table id="tblAgr"><thead><tr><th>${AGR[RF.agrupar]}</th><th class="num">Qtd.</th><th class="num">Receitas</th><th class="num">Despesas</th><th class="num">Saldo</th><th class="num">Em aberto</th><th class="num">% das despesas</th></tr></thead><tbody>
    ${G.map(g=>`<tr style="cursor:pointer" onclick="relDrill(${jsArg(g.k)})" title="Clique para filtrar"><td><b>${esc(g.n)}</b></td><td class="num">${g.q}</td><td class="num">${g.r?brl(g.r):''}</td><td class="num">${g.d?brl(g.d):''}</td><td class="num ${g.r-g.d<0?'neg':'pos'}">${brl(g.r-g.d)}</td><td class="num">${g.ab?brl(g.ab):''}</td><td class="num muted">${tD&&g.d?(g.d/tD*100).toFixed(1).replace('.',',')+'%':''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nada no período com esses filtros.</td></tr>'}
    ${G.length?`<tr><td><b>Total</b></td><td class="num"><b>${L.length}</b></td><td class="num"><b>${brl(tR)}</b></td><td class="num"><b>${brl(tD)}</b></td><td class="num ${tR-tD<0?'neg':'pos'}"><b>${brl(tR-tD)}</b></td><td class="num"><b>${brl(sum(aberto))}</b></td><td></td></tr>`:''}
  </tbody></table>`;

  $('#view').innerHTML = painelFiltros('rel') + `
  <div class="grid g4">
    ${(()=>{ const pR=rec.filter(l=>l.pago).reduce((a,l)=>a+Number(l.valor),0), pD=desp.filter(l=>l.pago).reduce((a,l)=>a+Number(l.valor),0);
      // resultado: sempre sem despesas de terceiros / custas reembolsáveis (igual ao painel)
      const meu=x=>!ehDeTerc(x), real=pR-pD-(rec.filter(l=>l.pago&&!meu(l)).reduce((a,l)=>a+Number(l.valor),0)-desp.filter(l=>l.pago&&!meu(l)).reduce((a,l)=>a+Number(l.valor),0)),
        prevMeu=rec.filter(meu).reduce((a,l)=>a+Number(l.valor),0)-desp.filter(meu).reduce((a,l)=>a+Number(l.valor),0);
      return `<div class="card kpi"><div class="lbl">Receitas</div><div class="val">${brl(tR)}</div><div class="sub">${brl(pR)} recebido · ${rec.length} lançamento(s)</div></div>
    <div class="card kpi"><div class="lbl">Despesas</div><div class="val">${brl(tD)}</div><div class="sub">${brl(pD)} pago · ${desp.length} lançamento(s)${(()=>{ const t=desp.filter(ehDeTerc).reduce((a,l)=>a+Number(l.valor),0); return t>0.004?' · '+brl(t)+' de terceiros':''; })()}</div></div>
    <div class="card kpi"><div class="lbl">Resultado realizado</div><div class="val ${real<0?'neg':'pos'}">${brl(real)}</div><div class="sub">recebido − pago · previsto ${brl(prevMeu)}${inclTerc()&&L.some(ehDeTerc)?' · sem terceiros':''}</div></div>`; })()}
    <div class="card kpi"><div class="lbl">Em aberto</div><div class="val">${brl(sum(aberto))}</div><div class="sub ${venc.length?'neg':''}">${venc.length?brl(sum(venc))+' vencido':'nada vencido'}</div></div>
  </div>
  ${acr>0.004||desc>0.004?`<div class="grid g2" style="margin-top:14px"><div class="card kpi"><div class="lbl">Acréscimos pagos (juros/multas)</div><div class="val neg">${brl(acr)}</div></div><div class="card kpi"><div class="lbl">Descontos / valores a menor</div><div class="val pos">${brl(desc)}</div></div></div>`:''}
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Evolução no período</h3><div class="chart-box"><canvas id="chRelFluxo"></canvas></div></div>
    <div class="card"><h3>Despesas por ${RF.agrupar==='dre'?'categoria':AGR[RF.agrupar].toLowerCase()}</h3><div class="chart-box"><canvas id="chRelPizza"></canvas></div></div>
  </div>
  ${htmlFluxo(fluxoDoRelatorio(RF, de, ate, escs))}
  <div class="card" style="margin-top:14px;padding:0"><div style="padding:16px 18px 0"><h3>${RF.agrupar==='dre'?'Demonstrativo de resultado':'Resumo por '+AGR[RF.agrupar].toLowerCase()} <span class="muted no-print" style="font-weight:400">${RF.agrupar!=='dre'?'· clique numa linha para filtrar':''}</span></h3></div><div class="tbl-wrap" style="max-height:none">${tabAgr}</div></div>
  <div class="card" style="margin-top:14px;padding:0" id="relDet"><div style="padding:16px 18px 0" class="row"><h3 class="grow">Todos os lançamentos (${L.length})</h3>
    <select class="no-print" onchange="relSet('ordem',this.value)" style="padding:5px 8px;border:1px solid var(--line);border-radius:6px;margin-bottom:12px"><option value="data" ${RF.ordem==='data'?'selected':''}>Ordenar por data</option><option value="valor" ${RF.ordem==='valor'?'selected':''}>Por valor</option><option value="desc" ${RF.ordem==='desc'?'selected':''}>Por descrição</option></select>
    <label class="chk no-print" style="margin:0 0 12px 12px;white-space:nowrap"><input type="checkbox" ${relPorMes()?'checked':''} onchange="lsSet('fbb_rel_mes',this.checked?'1':'0');relAtualizar('rel')"> Separar por mês</label></div>
    <div class="tbl-wrap" style="max-height:none">${relTabela(L,ref,ambos,relPorMes())}</div></div>`;

  // gráfico de evolução (mês a mês, ou ano a ano se o período for longo)
  const datasL=L.map(l=>ref(l)).filter(Boolean).sort();
  const meses=[]; let cur=ym(RF.preset==='tudo'&&datasL.length?datasL[0]:de); const fim=ym(RF.preset==='tudo'&&datasL.length?datasL[datasL.length-1]:ate); let guard=0; while(cur<=fim && guard<400){ meses.push(cur); cur=ym(addMeses(cur+'-01',1)); guard++; }
  const porAno = meses.length>24;
  const chaves = porAno ? [...new Set(L.map(l=>ref(l).slice(0,4)))].sort() : meses;
  const kOf = l => porAno ? ref(l).slice(0,4) : ym(ref(l));
  if(RF.preset==='tudo' && !porAno){ const usados=new Set(L.map(kOf)); while(chaves.length && !usados.has(chaves[0])) chaves.shift(); while(chaves.length && !usados.has(chaves[chaves.length-1])) chaves.pop(); }
  if(chaves.length && L.length){
    graficos.push(new Chart($('#chRelFluxo'),{type:'bar',data:{labels:chaves.map(k=>porAno?k:MES_C[+k.slice(5)-1]+'/'+k.slice(2,4)),datasets:[
      {label:'Receitas',data:chaves.map(k=>sum(rec.filter(l=>kOf(l)===k))),backgroundColor:CORES[0],borderRadius:4,borderSkipped:'bottom',maxBarThickness:18},
      {label:'Despesas',data:chaves.map(k=>sum(desp.filter(l=>kOf(l)===k))),backgroundColor:CORES[1],borderRadius:4,borderSkipped:'bottom',maxBarThickness:18}]},options:optsBar()}));
  } else $('#chRelFluxo').parentElement.innerHTML='<div class="empty">Sem dados.</div>';
  const agrP = RF.agrupar==='dre' ? 'categoria' : RF.agrupar;
  const pz={}; desp.forEach(l=>{ const ag=RF.agrupar; RF.agrupar=agrP; const [,n]=chaveGrupo(l,ref); RF.agrupar=ag; pz[n]=(pz[n]||0)+Number(l.valor); });
  let pares=Object.entries(pz).sort((a,b)=>b[1]-a[1]); if(agrP==='mes') pares.sort((a,b)=>0);
  if(pares.length>8){ const resto=pares.slice(7).reduce((s,p)=>s+p[1],0); pares=pares.slice(0,7).concat([['Outros',resto]]); }
  if(pares.length){
    graficos.push(new Chart($('#chRelPizza'),{type:'doughnut',data:{labels:pares.map(p=>p[0]),datasets:[{data:pares.map(p=>p[1]),backgroundColor:pares.map((p,i)=>i===7?OUTROS:CORES[i]),borderColor:'#fff',borderWidth:2}]},
      options:{maintainAspectRatio:false,cutout:'62%',plugins:{legend:{position:'right',labels:{boxWidth:10,color:'#5f6670'}},tooltip:{callbacks:{label:c=>' '+c.label+': '+brl(c.raw)+' ('+(c.raw/tD*100).toFixed(1).replace('.',',')+'%)'}}}}}));
  } else $('#chRelPizza').parentElement.innerHTML='<div class="empty">Sem despesas no filtro.</div>';
};
/* ===== Fluxo de caixa: saldo inicial + entradas − saídas = saldo final, só o que foi pago/recebido ===== */
/* filtros de conteúdo (categoria, cliente, situação etc.): com eles ativos, o fluxo mostra só o movimento filtrado, sem saldo de conta */
const relFiltroConteudo = RF => !!(arrF(RF.tipo).length||(RF.terc||[]).length||arrF(RF.sit).some(x=>x!=='pago')||RF.cats.length||RF.favs.length||RF.clis.length||arrF(RF.nat).length||RF.procs.length||RF.vmin!==''||RF.vmax!==''||arrF(RF.parc).length||arrF(RF.nf).length||RF.busca);
function fluxoDoRelatorio(RF, de, ate, escs){
  const sits=arrF(RF.sit), ab=['aberto','vencido'], sitPg=sits.filter(x=>!ab.includes(x)), sitAb=sits.filter(x=>ab.includes(x));
  const Lc = sits.length && !sitPg.length ? [] : relDados({...RF, regime:'caixa', sit: sitPg}).L;
  const Lp = sits.length && !sitAb.length ? [] : relDados({...RF, regime:'vencimento', sit: sitAb.includes('aberto')||!sitAb.length ? ['aberto'] : ['vencido']}).L.filter(l=>!l.pago);
  return fluxoCaixa(RF.preset==='tudo'?null:de, ate, escs, RF.contas.filter(x=>x!=='∅'), {Lc, Lp, conteudo:relFiltroConteudo(RF)});
}
function fluxoCaixa(de, ate, escs, contasSel, filt=null){
  let contas=S.contas.filter(c=>escs.includes(c.escopo) && c.tipo!=='cartao');
  if(contasSel && contasSel.length) contas=contas.filter(c=>contasSel.includes(c.id));
  const ids=new Set(contas.map(c=>c.id));
  const mov=[]; // {d, conta, v, interno, l}
  const base = filt ? (filt.conteudo ? filt.Lc : S.lanc) : S.lanc;
  for(const l of base){
    if(!l.pago) continue; const d=l.data_pagamento||l.data; if(!d) continue; const v=Number(l.valor);
    if(l.tipo==='transferencia'){
      const a=ids.has(l.conta_id), b=ids.has(l.conta_destino_id), interno=a&&b;
      if(a) mov.push({d,conta:l.conta_id,v:-v,interno,l}); if(b) mov.push({d,conta:l.conta_destino_id,v:v,interno,l});
    } else if(ids.has(l.conta_id)) mov.push({d,conta:l.conta_id,v:l.tipo==='receita'?v:-v,interno:false,l});
  }
  const semSaldo = !!(filt && filt.conteudo);
  const ini0=Object.fromEntries(contas.map(c=>[c.id,semSaldo?0:(Number(c.saldo_inicial)||0)]));
  if(!de){ const ds=mov.map(m=>m.d).sort(); de=ds[0]||hoje(); }
  const porConta=contas.map(c=>{ const ms=mov.filter(m=>m.conta===c.id); const antes=ms.filter(m=>m.d<de).reduce((a,m)=>a+m.v,0);
    const per=ms.filter(m=>m.d>=de&&m.d<=ate); const ent=per.filter(m=>m.v>0).reduce((a,m)=>a+m.v,0), sai=-per.filter(m=>m.v<0).reduce((a,m)=>a+m.v,0);
    const si=ini0[c.id]+antes; return {c,si,ent,sai,sf:si+ent-sai}; });
  const tot=porConta.reduce((a,x)=>({si:a.si+x.si,ent:a.ent+x.ent,sai:a.sai+x.sai,sf:a.sf+x.sf}),{si:0,ent:0,sai:0,sf:0});
  // por dia (ou por mês em períodos longos), sem as transferências entre as contas escolhidas
  const ext=mov.filter(m=>!m.interno && m.d>=de && m.d<=ate);
  const longo = diasEntreIso(de,ate)>62; const chave=m=>longo?m.d.slice(0,7):m.d;
  const grupos={}; ext.forEach(m=>{ const k=chave(m); const g=grupos[k]=grupos[k]||{k,ent:0,sai:0}; if(m.v>0) g.ent+=m.v; else g.sai-=m.v; });
  let saldo=tot.si; const linhas=Object.values(grupos).sort((a,b)=>a.k.localeCompare(b.k)).map(g=>{ const si=saldo; saldo+=g.ent-g.sai; return {...g,si,sf:saldo}; });
  // previsto: o que vence no período e ainda não foi pago/recebido (fora cartão)
  const pend=(filt ? filt.Lp : S.lanc.filter(l=>!l.pago && escs.includes(l.escopo) && (l.vencimento||l.data)<=ate && (!contasSel||!contasSel.length||contasSel.includes(l.conta_id)))).filter(l=>!l.pago && l.tipo!=='transferencia' && byId(S.contas,l.conta_id)?.tipo!=='cartao');
  const aRec=pend.filter(l=>l.tipo==='receita').reduce((a,l)=>a+Number(l.valor),0), aPag=pend.filter(l=>l.tipo==='despesa').reduce((a,l)=>a+Number(l.valor),0);
  return {de,ate,porConta:semSaldo?porConta.filter(x=>x.ent||x.sai):porConta,tot,linhas,longo,aRec,aPag,prev:tot.sf+aRec-aPag,semSaldo};
}
const diasEntreIso=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
function htmlFluxo(F){
  const cel=(v,cls='')=>`<td class="num ${cls}">${brl(v)}</td>`;
  return `<div class="card" style="margin-top:14px;padding:0"><div style="padding:16px 18px 0"><h3>Fluxo de caixa <span class="muted" style="font-weight:400">· ${fdata(F.de)} a ${fdata(F.ate)} · só o que foi efetivamente pago ou recebido${F.semSaldo?' · <b>movimento dos lançamentos filtrados</b> (saldo das contas não se aplica com filtros de categoria, cliente etc.)':''}</span></h3></div>
  <div class="tbl-wrap" style="max-height:none"><table id="tblFluxoC"><thead><tr><th>Conta</th><th class="num">Saldo inicial</th><th class="num">Entradas</th><th class="num">Saídas</th><th class="num">Saldo final</th></tr></thead><tbody>
  ${F.porConta.map(x=>`<tr><td>${esc(x.c.nome)}${x.c.escopo==='pessoal'?' <span class="muted">(Pessoal)</span>':''}</td>${cel(x.si,x.si<0?'neg':'')}${cel(x.ent,'pos')}${cel(x.sai,'neg')}${cel(x.sf,x.sf<0?'neg':'')}</tr>`).join('')}
  <tr><td><b>Total</b></td><td class="num"><b>${brl(F.tot.si)}</b></td><td class="num pos"><b>${brl(F.tot.ent)}</b></td><td class="num neg"><b>${brl(F.tot.sai)}</b></td><td class="num ${F.tot.sf<0?'neg':''}"><b>${brl(F.tot.sf)}</b></td></tr>
  ${F.aRec||F.aPag?`<tr><td colspan="4" class="muted">Previsto até ${fdata(F.ate)}: + ${brl(F.aRec)} a receber − ${brl(F.aPag)} a pagar</td><td class="num"><b>${brl(F.prev)}</b></td></tr>`:''}
  </tbody></table></div>
  ${F.linhas.length?`<div style="padding:8px 18px 0"><h3 style="font-size:13px">Movimento ${F.longo?'mês a mês':'dia a dia'}</h3></div><div class="tbl-wrap" style="max-height:none"><table id="tblFluxoD"><thead><tr><th>${F.longo?'Mês':'Dia'}</th><th class="num">Saldo inicial</th><th class="num">Entradas</th><th class="num">Saídas</th><th class="num">Saldo final</th></tr></thead><tbody>
  ${F.linhas.map(g=>`<tr><td>${F.longo?MES_C[+g.k.slice(5)-1]+'/'+g.k.slice(0,4):fdata(g.k)}</td>${cel(g.si,g.si<0?'neg':'')}${cel(g.ent,'pos')}${cel(g.sai,'neg')}${cel(g.sf,g.sf<0?'neg':'')}</tr>`).join('')}</tbody></table></div>`:'<p class="muted" style="padding:0 18px 12px">Nenhuma entrada ou saída no período.</p>'}</div>`;
}
function relDRE(L,tR,tD){
  const ag = tipo => { const o={}; L.filter(l=>l.tipo===tipo).forEach(l=>{ const k=nomeCat(l.categoria_id); o[k]=(o[k]||0)+Number(l.valor); }); return Object.entries(o).sort((a,b)=>b[1]-a[1]); };
  const lin=(arr,tot)=>arr.map(([k,v])=>`<tr><td style="padding-left:24px">${esc(k)}</td><td class="num">${brl(v)}</td><td class="num muted">${tot?(v/tot*100).toFixed(1).replace('.',',')+'%':''}</td></tr>`).join('');
  return `<table id="tblAgr"><thead><tr><th>Conta</th><th class="num">Valor</th><th class="num">%</th></tr></thead><tbody>
    <tr><td><b>Receitas</b></td><td class="num"><b>${brl(tR)}</b></td><td></td></tr>${lin(ag('receita'),tR)}
    <tr><td><b>Despesas</b></td><td class="num"><b>${brl(tD)}</b></td><td></td></tr>${lin(ag('despesa'),tD)}
    <tr><td><b>Resultado</b></td><td class="num ${tR-tD<0?'neg':'pos'}"><b>${brl(tR-tD)}</b></td><td class="num muted">${tR?((tR-tD)/tR*100).toFixed(1).replace('.',',')+'% das receitas':''}</td></tr></tbody></table>`;
}
const relPorMes = () => lsGet('fbb_rel_mes','0')==='1';
function relTabela(L,ref,ambos,porMes){
  if(!L.length) return '<div class="empty">Nenhum lançamento com esses filtros.</div>';
  const nc=ambos?9:8;
  // separado por mês: cada mês com um título e o total de receitas, despesas e saldo; dentro do mês, a ordem escolhida
  const linhas = !porMes ? L.map(l=>linhaRel(l,ambos)).join('') : (()=>{
    const g={}; L.forEach(l=>{ const k=ym(ref(l)||l.data); (g[k]=g[k]||[]).push(l); });
    const ks=Object.keys(g).sort(); if(RF.ordem==='data_desc') ks.reverse();
    return ks.map(k=>{ const M=g[k], r=M.filter(l=>l.tipo==='receita').reduce((s,l)=>s+Number(l.valor),0), d=M.filter(l=>l.tipo==='despesa').reduce((s,l)=>s+Number(l.valor),0);
      return `<tr class="rel-mes"><td colspan="${nc}" style="background:var(--bg);padding:10px 12px;border-top:2px solid var(--line)"><b style="font-size:14px;text-transform:capitalize">${MESES[+k.slice(5)-1]} ${k.slice(0,4)}</b> <span class="muted" style="font-size:12.5px">· ${M.length} lançamento(s)</span></td>
        <td class="num" style="background:var(--bg);border-top:2px solid var(--line);white-space:nowrap;font-size:12.5px">${r?`<span class="pos">+${brl(r)}</span><br>`:''}${d?`<span>−${brl(d)}</span><br>`:''}<b class="${r-d<0?'neg':'pos'}">${brl(r-d)}</b></td></tr>`+M.map(l=>linhaRel(l,ambos)).join(''); }).join(''); })();
  return `<table><thead><tr><th>Data</th><th>Vencimento</th><th>Pagamento</th>${ambos?'<th>Área</th>':''}<th>Descrição</th><th>Favorecido</th><th>Categoria</th><th>Conta</th><th>Situação</th><th class="num">Valor</th></tr></thead><tbody>${linhas}</tbody></table>`;
}
function linhaRel(l,ambos){ return [l].map(l=>{ const st=statusL(l); const p=byId(S.processos,l.processo_id); const sinal=l.tipo==='despesa'?'−':l.tipo==='transferencia'?'⇄ ':'';
    return `<tr style="cursor:pointer" onclick="formLanc('${l.id}')"><td>${fdata(l.data)}</td><td>${fdata(l.vencimento)}</td><td>${fdata(l.data_pagamento)}</td>${ambos?`<td>${l.escopo==='pessoal'?'Pessoal':'Escritório'}</td>`:''}
    <td>${esc(l.descricao)}${sufParc(l)}${pillTerc(l)}${l.cliente_id?`<br><span class="muted">${esc(nomeCli(l.cliente_id))}${p?' · '+esc(p.numero||''):''}</span>`:''}</td>
    <td>${esc(nomeFav(l.favorecido_id))}</td><td>${l.tipo==='transferencia'?'<span class="muted">Transferência</span>':esc(nomeCat(l.categoria_id))}</td><td>${esc(nomeContaA(l.conta_id))}${l.tipo==='transferencia'?' → '+esc(nomeContaA(l.conta_destino_id)):''}</td>
    <td><span class="pill ${l.tipo==='transferencia'?'neu':st.cls}">${l.tipo==='transferencia'?'Transf.':st.t}</span></td><td class="num ${l.tipo==='receita'?'pos':''}">${sinal}${brl(l.valor)}${difTxt(l)}</td></tr>`; })[0];
}
window.relLimpar=(ctx='rel')=>{ const ag=FILTROS[ctx].agrupar; Object.assign(FILTROS[ctx],novoFiltro(FILTRO_PADRAO[ctx]),{agrupar:ag, semCartao:FILTROS[ctx].semCartao}); render(); };
window.exportarRelatorio = (ctx='rel') => {
  const RF=FILTROS[ctx]; const {L,ref,de,ate} = relDados(RF);
  const wb=XLSX.utils.book_new();
  const sum=t=>L.filter(l=>l.tipo===t).reduce((s,l)=>s+Number(l.valor),0);
  const res=[['Relatório Barbosa e Biondi Advogados'],['Filtros', relResumoTexto(de,ate,RF)],['Gerado em', new Date().toLocaleString('pt-BR')],[],['Receitas',sum('receita')],['Despesas',sum('despesa')],['Resultado',sum('receita')-sum('despesa')],['Em aberto',L.filter(l=>!l.pago&&l.tipo!=='transferencia').reduce((s,l)=>s+Number(l.valor),0)],['Lançamentos',L.length]];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(res), 'Resumo');
  if(ctx==='rel'){ const escs=RF.escopo==='ambos'?['pessoal','escritorio']:[S.escopo]; const F=fluxoDoRelatorio(RF, de, ate, escs);
    const fc=[['Fluxo de caixa', fdata(F.de)+' a '+fdata(F.ate)],[],['Conta','Saldo inicial','Entradas','Saídas','Saldo final']].concat(F.porConta.map(x=>[x.c.nome,x.si,x.ent,x.sai,x.sf]),[['Total',F.tot.si,F.tot.ent,F.tot.sai,F.tot.sf]],
      F.aRec||F.aPag?[[],['Previsto até '+fdata(F.ate),'','+ a receber',F.aRec,''],['','','− a pagar',F.aPag,''],['','','Saldo previsto','',F.prev]]:[],
      [[],[F.longo?'Mês':'Dia','Saldo inicial','Entradas','Saídas','Saldo final']], F.linhas.map(g=>[F.longo?g.k:fdata(g.k),g.si,g.ent,g.sai,g.sf]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(fc), 'Fluxo de caixa'); }
  const tb=ctx==='rel'&&$('#tblAgr'); if(tb) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tb,{raw:false}), RF.agrupar==='dre'?'DRE':'Por '+AGR[RF.agrupar].slice(0,24).replace(/[\/\\?*\[\]:]/g,'-'));
  const rows=L.map(l=>({Data:fdata(l.data),Vencimento:fdata(l.vencimento),Pagamento:fdata(l.data_pagamento),Área:l.escopo==='pessoal'?'Pessoal':'Escritório',Tipo:l.tipo,Descrição:l.descricao+(l.total_parcelas>1?` (${l.parcela}/${l.total_parcelas})`:''),Favorecido:nomeFav(l.favorecido_id),Cliente:nomeCli(l.cliente_id),Processo:byId(S.processos,l.processo_id)?.numero||'',Honorário:NAT[l.natureza_honorario]||'',Categoria:l.tipo==='transferencia'?'':nomeCat(l.categoria_id),Conta:nomeConta(l.conta_id),'Conta destino':nomeConta(l.conta_destino_id),Situação:l.tipo==='transferencia'?'Transferência':statusL(l).t,'Valor previsto':l.valor_original!=null?Number(l.valor_original):'',Valor:(l.tipo==='despesa'?-1:1)*Number(l.valor),'Forma de pagamento':l.forma_pagamento||(l.efi_charge_id?'Boleto':''),'Nº contrato':l.numero_contrato||'',Declarado:l.escopo==='escritorio'&&l.tipo==='receita'?(l.declarado?'Sim':'Não'):'','NF emitida':l.escopo==='escritorio'&&l.tipo==='receita'?(l.nf_emitida?'Sim':'Não'):'','Nº NF':l.nf_numero||'',Observações:l.obs&&!l.obs.startsWith('fatura:')?l.obs:''}));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Lançamentos');
  XLSX.writeFile(wb, `${ctx==='rel'?'relatorio':'lancamentos'}_${de}_a_${ate}.xlsx`);
};

/* ---------- CADASTROS ---------- */
VIEWS.cadastros = () => {
  $('#view').innerHTML = `<div class="grid g2">
  <div class="card"><div class="row" style="margin-bottom:8px"><h3 class="grow" style="margin:0">Contas e cartões</h3><button class="btn sm pri" onclick="formConta()">+ Conta</button></div>
    ${(()=>{ const item=c=>`<div class="list-item"><span class="grow">${esc(c.nome)} ${!c.ativo?'<span class="pill neu">inativa</span>':''}<br><span class="muted">${tipoContaNome(c.tipo)}</span></span>${c.tipo==='cartao'?`<span>${linhaCartao(c)}</span>`:`<b>${brl(saldoConta(c))}</b>`}<button class="btn sm" onclick="formConta('${c.id}')">Editar</button></div>`;
      const C=contasE(), contas=C.filter(c=>c.tipo!=='cartao'), cartoes=C.filter(c=>c.tipo==='cartao');
      const tit=t=>`<div class="muted" style="margin:10px 0 2px;font-size:12px;text-transform:uppercase">${t}</div>`;
      if(!C.length) return '<div class="empty">Nenhuma conta.</div>';
      return (contas.length?tit('Contas')+contas.map(item).join(''):'')+(cartoes.length?tit('Cartões de crédito')+cartoes.map(item).join(''):''); })()}</div>
  <div class="card"><div class="row" style="margin-bottom:8px"><h3 class="grow" style="margin:0">Categorias</h3><button class="btn sm pri" onclick="formCat()">+ Categoria</button></div>
    ${['receita','despesa'].map(t=>`<div class="muted" style="margin:10px 0 2px;font-size:12px;text-transform:uppercase">${t==='receita'?'Receitas':'Despesas'}</div>`+catsE(t).map(c=>`<div class="list-item"><span class="grow">${esc(c.nome)}${c.fora_resultado?' <span class="pill neu" style="font-size:11px;padding:1px 7px" title="Não conta como receita/despesa no painel e nos relatórios">fora do resultado</span>':''}</span><button class="btn sm" onclick="formCat('${c.id}')">Editar</button></div>`).join('')).join('')}</div>
  </div>`;
};
window.formConta = id => {
  const c = id?byId(S.contas,id):{nome:'',tipo:'corrente',saldo_inicial:0,limite:'',dia_fechamento:'',dia_vencimento:'',ativo:true};
  abrirModal(`<h3>${id?'Editar':'Nova'} conta</h3>
  <div class="fgrid"><label class="f s2"><span>Nome</span><input id="ctNome" value="${esc(c.nome)}" placeholder="Ex.: Banco do Brasil, Nubank..."></label>
  <label class="f"><span>Tipo</span><select id="ctTipo">${['corrente','poupanca','carteira','investimento','cartao'].map(t=>`<option value="${t}" ${c.tipo===t?'selected':''}>${tipoContaNome(t)}</option>`).join('')}</select></label>
  <label class="f"><span id="ctSaldoLbl">Saldo inicial</span><input id="ctSaldo" type="number" step="0.01" value="${c.saldo_inicial}"></label>
  <div class="s2 fgrid" id="ctCartao" style="grid-template-columns:1fr 1fr 1fr;gap:0 12px">
    <label class="f"><span>Limite</span><input id="ctLim" type="number" step="0.01" value="${c.limite??''}"></label>
    <label class="f"><span>Dia de fechamento</span><input id="ctFech" type="number" min="1" max="31" value="${c.dia_fechamento??''}"></label>
    <label class="f"><span>Dia de vencimento</span><input id="ctVenc" type="number" min="1" max="31" value="${c.dia_vencimento??''}"></label></div>
  <label class="chk s2"><input type="checkbox" id="ctAtivo" ${c.ativo?'checked':''}> Conta ativa</label></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="ctDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ctOk">Salvar</button></div>`);
  const tg=()=>{ const cart=$('#ctTipo').value==='cartao'; $('#ctCartao').classList.toggle('hidden',!cart); $('#ctSaldoLbl').textContent=cart?'Limite já usado hoje (faturas em aberto)':'Saldo inicial'; }; $('#ctTipo').onchange=tg; tg();
  $('#ctOk').onclick = async()=>{
    const cart=$('#ctTipo').value==='cartao';
    const row={escopo:S.escopo,nome:$('#ctNome').value.trim(),tipo:$('#ctTipo').value,saldo_inicial:Number($('#ctSaldo').value)||0,limite:cart&&$('#ctLim').value?Number($('#ctLim').value):null,dia_fechamento:cart&&$('#ctFech').value?Number($('#ctFech').value):null,dia_vencimento:cart&&$('#ctVenc').value?Number($('#ctVenc').value):null,ativo:$('#ctAtivo').checked};
    if(!row.nome){toast('Informe o nome.');return;}
    if(cart && (!row.dia_fechamento || !row.dia_vencimento)){ toast('Informe o dia de fechamento e o dia de vencimento do cartão: sem eles as faturas saem com vencimento errado.'); return; }
    if(id){ await q(sb.from('contas').update(row).eq('id',id)); Object.assign(c,row);} else { const d=await q(sb.from('contas').insert(row).select()); S.contas.push(...d);} fecharModal(); render();
  };
  if(id) $('#ctDel').onclick=()=>confirmar('Excluir esta conta? Os lançamentos ficam sem conta vinculada. Se só não usa mais, prefira desmarcar "Conta ativa".',async()=>{ await q(sb.from('contas').delete().eq('id',id)); S.contas=S.contas.filter(x=>x.id!==id); S.lanc.forEach(l=>{ if(l.conta_id===id)l.conta_id=null; if(l.conta_destino_id===id)l.conta_destino_id=null; }); render(); });
};
window.formCat = id => {
  const c = id?byId(S.categorias,id):{nome:'',tipo:'despesa'};
  abrirModal(`<h3>${id?'Editar':'Nova'} categoria</h3><div class="fgrid"><label class="f"><span>Nome</span><input id="caNome" value="${esc(c.nome)}"></label>
  <label class="f"><span>Tipo</span><select id="caTipo"><option value="despesa" ${c.tipo==='despesa'?'selected':''}>Despesa</option><option value="receita" ${c.tipo==='receita'?'selected':''}>Receita</option></select></label></div>
  <label class="chk"><input type="checkbox" id="caFora" ${c.fora_resultado?'checked':''}> Não conta como receita/despesa (dinheiro de passagem)</label>
  <p class="muted" style="font-size:12.5px;margin:-4px 0 10px">Use para dinheiro que só passa pela conta, como um valor passado na maquininha com o seu próprio cartão. Continua no saldo das contas e na fatura do cartão, mas fica fora do painel, dos relatórios e das notas fiscais.</p>
  <div class="modal-actions">${id?'<button class="btn danger" id="caDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="caOk">Salvar</button></div>`);
  $('#caOk').onclick=async()=>{ const row={escopo:S.escopo,nome:$('#caNome').value.trim(),tipo:$('#caTipo').value}; if(!row.nome){toast('Informe o nome.');return;}
    if($('#caFora').checked || c.fora_resultado) row.fora_resultado=$('#caFora').checked;
    const r = id ? await sb.from('categorias').update(row).eq('id',id).select() : await sb.from('categorias').insert(row).select();
    if(r.error){ toast(/fora_resultado/.test(r.error.message||'')?'Para usar "não conta como receita/despesa", rode antes a migração 55 no Supabase.':'Erro: '+r.error.message); return; }
    if(id) Object.assign(c,row); else S.categorias.push(...r.data); fecharModal(); render(); };
  if(id) $('#caDel').onclick=()=>confirmar('Excluir esta categoria? Os lançamentos ficam "Sem categoria".',async()=>{ await q(sb.from('categorias').delete().eq('id',id)); S.categorias=S.categorias.filter(x=>x.id!==id); S.lanc.forEach(l=>{ if(l.categoria_id===id)l.categoria_id=null; }); render(); });
};
