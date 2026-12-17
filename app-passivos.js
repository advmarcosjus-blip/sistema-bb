/* =====================================================================
   PASSIVOS (Pessoal): itens em aberto, em negociação ou em acordo.
   Ficam fora do painel; ao fechar um acordo, as parcelas viram lançamentos.
   ===================================================================== */
const SIT_PAS = {aberto:'Em aberto', negociacao:'Em negociação', acordo:'Em acordo', encerrado:'Encerrado'};
const SIT_PAS_COR = {aberto:'late', negociacao:'wait', acordo:'neu', encerrado:'ok'};
const PRI_PAS = {1:'Alta', 2:'Média', 3:'Baixa'};
const PSF = {sit:'ativos'};
// parcelas do acordo: pagas e em aberto (lançamentos do mesmo grupo)
const parcPas = p => p.grupo_id ? S.lanc.filter(l=>l.grupo_id===p.grupo_id) : [];
// histórico: [{d: data, v: valor, s: situação, de: situação anterior (se mudou), obs}]
const histPas = p => Array.isArray(p.historico) ? p.historico : [];
const histVals = p => histPas(p).filter(h=>h.v!=null).sort((a,b)=>(a.d||'').localeCompare(b.d||''));
const setaPas = p => { const H=histVals(p); if(H.length<2) return ''; const a=Number(H[H.length-2].v), b=Number(H[H.length-1].v); if(Math.abs(b-a)<0.005) return '';
  return ` <span class="${b>a?'neg':'pos'}" title="${b>a?'Subiu':'Caiu'} ${brl(Math.abs(b-a))} desde a consulta anterior (${fdata(H[H.length-2].d)})">${b>a?'▲':'▼'}</span>`; };
// grava no banco; se a coluna do histórico ainda não existir (migração 47), salva sem ele
async function gravarPas(id, row){
  const tenta = r => id ? sb.from('passivos').update(r).eq('id',id).select() : sb.from('passivos').insert(r).select();
  let res = await tenta(row);
  if(res.error && 'historico' in row && /historico/i.test(res.error.message||'')){ const {historico,...sem}=row; res=await tenta(sem); if(!res.error) toast('Salvo, mas sem histórico: rode a migração 47 no Supabase.'); }
  if(res.error) throw res.error; return res.data;
}
const saldoPas = p => { if(p.situacao==='encerrado') return 0; if(p.situacao==='acordo' && p.grupo_id) return parcPas(p).filter(l=>!l.pago).reduce((a,l)=>a+Number(l.valor),0); return Number(p.valor_atual)||0; };

VIEWS.passivos = () => {
  if(S.escopo!=='pessoal' || discreto()){ S.view='painel'; return render(); }
  if(S.passivosErro){ $('#view').innerHTML='<div class="card"><h3>Falta um passo no banco de dados</h3><p>Rode a migração 46 (migracao_46_passivos.sql) no Supabase e atualize a página.</p></div>'; return; }
  const P=(S.passivos||[]), sum=a=>a.reduce((t,x)=>t+x,0);
  const ativos=P.filter(p=>p.situacao!=='encerrado');
  const L = P.filter(p=> PSF.sit==='ativos' ? p.situacao!=='encerrado' : PSF.sit ? p.situacao===PSF.sit : true)
    .sort((a,b)=>(a.situacao==='encerrado')-(b.situacao==='encerrado') || a.prioridade-b.prioridade || saldoPas(b)-saldoPas(a));
  const pagoAc = sum(P.flatMap(p=>parcPas(p).filter(l=>l.pago)).map(l=>Number(l.valor)));
  const porSit = k => sum(P.filter(p=>p.situacao===k).map(saldoPas));
  const seg=(v,t)=>`<button class="${PSF.sit===v?'on':''}" onclick="PSF.sit='${v}';render()">${t}</button>`;
  $('#view').innerHTML = `
  <div class="grid g4" style="margin-bottom:14px">
    <div class="card kpi"><div class="lbl">Total em aberto</div><div class="val ${sum(ativos.map(saldoPas))>0?'neg':''}">${brl(sum(ativos.map(saldoPas)))}</div><div class="sub">${ativos.length} item(ns)</div></div>
    <div class="card kpi"><div class="lbl">Em aberto / em negociação</div><div class="val">${brl(porSit('aberto')+porSit('negociacao'))}</div><div class="sub">${brl(porSit('aberto'))} parado · ${brl(porSit('negociacao'))} negociando</div></div>
    <div class="card kpi"><div class="lbl">Em acordo (falta pagar)</div><div class="val">${brl(porSit('acordo'))}</div><div class="sub">parcelas já estão em A pagar</div></div>
    <div class="card kpi"><div class="lbl">Já pago em acordos</div><div class="val pos">${brl(pagoAc)}</div></div>
  </div>
  <div class="filters"><div class="seg">${seg('ativos','Ativos')}${seg('aberto','Em aberto')}${seg('negociacao','Em negociação')}${seg('acordo','Em acordo')}${seg('encerrado','Encerrados')}${seg('','Todos')}</div>
    <span class="grow"></span><button class="btn pri" onclick="formPassivo()">+ Item</button></div>
  <div class="card" style="padding:0"><div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>Instituição</th><th>Situação</th><th>Prioridade</th><th class="num">Valor original</th><th class="num">Saldo atual</th><th></th></tr></thead><tbody>
  ${L.map(p=>{ const pc=parcPas(p), pg=pc.filter(l=>l.pago).length, prox=pc.filter(l=>!l.pago).sort((a,b)=>(a.vencimento||a.data).localeCompare(b.vencimento||b.data))[0];
    return `<tr style="cursor:pointer" onclick="if(!event.target.closest('button'))formPassivo('${p.id}')"><td><b>${esc(p.instituicao)}</b>${p.descricao?`<br><span class="muted">${esc(p.descricao)}</span>`:''}
      ${p.situacao==='acordo'&&pc.length?`<br><span class="muted" style="font-size:12px">${pg} de ${pc.length} parcela(s) paga(s)${prox?' · próxima '+fdata(prox.vencimento||prox.data)+' '+brl(prox.valor):''}</span>`:''}</td>
      <td><span class="pill ${SIT_PAS_COR[p.situacao]||'neu'}">${SIT_PAS[p.situacao]||p.situacao}</span></td><td>${PRI_PAS[p.prioridade]||''}</td>
      <td class="num">${p.valor_original!=null?brl(p.valor_original):'—'}</td>
      <td class="num"><b>${brl(saldoPas(p))}</b>${p.situacao!=='acordo'?setaPas(p):''}${p.atualizado_em&&p.situacao!=='acordo'?`<br><span class="muted" style="font-size:11.5px">em ${fdata(p.atualizado_em)}</span>`:''}</td>
      <td class="num" style="white-space:nowrap">${p.situacao!=='acordo'&&p.situacao!=='encerrado'?`<button class="btn sm" onclick="acordoPassivo('${p.id}')">Registrar acordo</button>`:''}</td></tr>`; }).join('') || `<tr><td colspan="6" class="empty">${P.length?'Nada nesta situação.':'Nenhum item. Clique em "+ Item" para começar.'}</td></tr>`}
  </tbody></table></div></div>
  <p class="muted" style="font-size:12.5px;margin-top:10px">Estes valores ficam fora do painel e dos relatórios. Quando você registra um acordo, as parcelas viram lançamentos em "A pagar" e passam a contar como despesa no mês de cada uma.</p>`;
};

window.formPassivo = id => {
  const p = id ? byId(S.passivos,id) : {instituicao:'',descricao:'',valor_original:'',valor_atual:'',atualizado_em:hoje(),situacao:'aberto',prioridade:2,obs:''};
  const pc = id ? parcPas(p) : [];
  abrirModal(`<h3>${id?'Editar item':'Novo item'}</h3>
  <div class="fgrid">
    <label class="f s2"><span>Instituição</span><input id="psI" value="${esc(p.instituicao||'')}" placeholder="Banco, loja, pessoa..."></label>
    <label class="f s2"><span>Descrição</span><input id="psD" value="${esc(p.descricao||'')}" placeholder="Ex.: cartão antigo, empréstimo, cheque especial"></label>
    <label class="f"><span>Valor original (R$)</span><input id="psVo" type="number" step="0.01" min="0" value="${p.valor_original??''}"></label>
    <label class="f"><span>Valor atual (R$)</span><input id="psVa" type="number" step="0.01" min="0" value="${p.valor_atual??''}"></label>
    <label class="f"><span>Valor atual consultado em</span><input id="psDt" type="date" min="2000-01-01" max="2100-12-31" value="${p.atualizado_em||''}"></label>
    <label class="f"><span>Situação</span><select id="psS">${Object.entries(SIT_PAS).map(([k,v])=>`<option value="${k}" ${p.situacao===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="f"><span>Prioridade</span><select id="psP">${Object.entries(PRI_PAS).map(([k,v])=>`<option value="${k}" ${String(p.prioridade)===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="f s2 s4"><span>Observações (protocolo, contato, propostas recebidas)</span><textarea id="psO" rows="3">${esc(p.obs||'')}</textarea></label>
  </div>
  ${id?(()=>{ const H=histPas(p).map((h,i)=>({...h,i})).sort((a,b)=>(b.d||'').localeCompare(a.d||'')||b.i-a.i), V=histVals(p);
    if(!H.length) return '<div class="muted" style="font-size:12.5px;margin-bottom:8px">Histórico: a partir de agora, cada mudança de valor ou de situação fica registrada aqui.</div>';
    return `<div style="margin-bottom:10px"><b style="font-size:13.5px">Histórico</b>${V.length>1?` <span class="muted" style="font-size:12.5px">· desde a 1ª consulta: ${(()=>{ const a=Number(V[0].v), b=Number(V[V.length-1].v), d=b-a; return `<span class="${d>0?'neg':d<0?'pos':''}">${d>0?'+':d<0?'−':''}${brl(Math.abs(d))}${a>0?` (${d>0?'+':d<0?'−':''}${Math.abs(d/a*100).toLocaleString('pt-BR',{maximumFractionDigits:1})}%)`:''}</span>`; })()}</span>`:''}
      <div style="max-height:190px;overflow:auto;margin-top:4px">${H.map(h=>{ const ix=V.findIndex(x=>x===histPas(p)[h.i]), pv=ix>0?V[ix-1]:null, dif=h.v!=null&&pv?Number(h.v)-Number(pv.v):null;
        return `<div class="list-item" style="font-size:13px;padding:5px 0"><span style="width:86px">${fdata(h.d)}</span><span class="grow">${h.v!=null?'<b>'+brl(h.v)+'</b>':''}${dif!=null&&Math.abs(dif)>=0.005?` <span class="${dif>0?'neg':'pos'}">${dif>0?'+':'−'}${brl(Math.abs(dif))}</span>`:''}${h.de?` <span class="muted">· ${SIT_PAS[h.de]||h.de} → ${SIT_PAS[h.s]||h.s}</span>`:h.s&&!pv?` <span class="muted">· ${SIT_PAS[h.s]||h.s}</span>`:''}${h.obs?` <span class="muted">· ${esc(h.obs)}</span>`:''}</span><button type="button" class="btn sm" title="Apagar esta linha do histórico" onclick="apagarHistPas('${p.id}',${h.i})">✕</button></div>`; }).join('')}</div></div>`; })():''}
  ${pc.length?`<div class="muted" style="font-size:12.5px;margin-bottom:8px">Acordo: ${pc.length} parcela(s) em Lançamentos (${pc.filter(l=>l.pago).length} paga(s)). Para mudar valores ou datas, edite as parcelas em Lançamentos.</div>`:''}
  <div class="err" id="psErr" style="color:#c0392b;font-size:13px"></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="psDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="psOk">Salvar</button></div>`);
  $('#psOk').onclick = async () => {
    const inst=$('#psI').value.trim(); if(!inst){ $('#psErr').textContent='Informe a instituição.'; return; }
    const n=v=>v===''?null:Number(v);
    const row={instituicao:inst, descricao:$('#psD').value.trim()||null, valor_original:n($('#psVo').value), valor_atual:n($('#psVa').value)??0, atualizado_em:$('#psDt').value||null, situacao:$('#psS').value, prioridade:Number($('#psP').value), obs:$('#psO').value.trim()||null};
    // histórico: guarda a mudança de valor (e de situação) com a data da consulta
    const dH=row.atualizado_em||hoje(), H=histPas(p).slice();
    if(!id) H.push({d:dH, v:row.valor_atual, s:row.situacao});
    else {
      const mudouV=Math.abs((Number(p.valor_atual)||0)-(row.valor_atual||0))>=0.005, mudouS=p.situacao!==row.situacao;
      if(mudouV && !histVals(p).length && Number(p.valor_atual)>0) H.push({d:p.atualizado_em||(p.created_at||'').slice(0,10)||dH, v:Number(p.valor_atual), s:p.situacao}); // valor de antes do histórico existir
      if(mudouV || mudouS) H.push({d:mudouV?dH:hoje(), v:mudouV?row.valor_atual:null, s:row.situacao, ...(mudouS?{de:p.situacao}:{})});
    }
    row.historico=H;
    try{ const r=await gravarPas(id,row); if(id) Object.assign(p,row); else S.passivos=(S.passivos||[]).concat(r); }
    catch(e){ $('#psErr').textContent='Não foi possível salvar: '+(e.message||e); return; }
    fecharModal(); toast('Salvo.'); render();
  };
  if(id) $('#psDel').onclick = () => confirmar(pc.length?'Excluir este item? As parcelas do acordo continuam em Lançamentos (exclua lá se quiser).':'Excluir este item?', async()=>{ await q(sb.from('passivos').delete().eq('id',id)); S.passivos=S.passivos.filter(x=>x.id!==id); render(); });
};

// acordo: gera as parcelas (e a entrada, se houver) como despesas pessoais (A pagar) e marca o item como "em acordo"
window.acordoPassivo = id => {
  const p=byId(S.passivos,id), cs=S.contas.filter(c=>c.escopo==='pessoal'&&c.tipo!=='cartao'&&c.ativo);
  abrirModal(`<h3>Registrar acordo · ${esc(p.instituicao)}</h3>
  <p class="muted">Os pagamentos viram despesas em "A pagar", no Pessoal, e entram no painel no mês de cada um.</p>
  <div class="fgrid">
    <label class="f"><span>Forma de pagamento</span><select id="acT"><option value="parc">Parcelado</option><option value="vista">À vista (pagamento único)</option></select></label>
    <label class="f acParc"><span>Tem entrada?</span><select id="acE"><option value="nao">Não</option><option value="sim">Sim</option></select></label>
  </div>
  <div class="fgrid acVista" style="display:none">
    <label class="f"><span>Valor (R$)</span><input id="acAV" type="number" step="0.01" min="0" value="${p.valor_atual||''}"></label>
    <label class="f"><span>Vencimento</span><input id="acAD" type="date" min="2000-01-01" max="2100-12-31" value="${hoje()}"></label>
  </div>
  <div class="fgrid acEnt" style="display:none">
    <label class="f"><span>Valor da entrada (R$)</span><input id="acEV" type="number" step="0.01" min="0"></label>
    <label class="f"><span>Vencimento da entrada</span><input id="acED" type="date" min="2000-01-01" max="2100-12-31" value="${hoje()}"></label>
  </div>
  <div class="fgrid acParc">
    <label class="f"><span>Nº de parcelas<span class="acSemEnt" style="display:none"> (sem contar a entrada)</span></span><input id="acN" type="number" min="1" max="240" value="1"></label>
    <label class="f"><span>Valor de cada parcela (R$)</span><input id="acV" type="number" step="0.01" min="0"></label>
    <label class="f"><span>Vencimento da 1ª parcela</span><input id="acD" type="date" min="2000-01-01" max="2100-12-31" value="${hoje()}"></label>
  </div>
  <div class="fgrid">
    <label class="f"><span>Pagar pela conta (opcional)</span><select id="acC"><option value="">—</option>${cs.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
  </div>
  <div class="muted" id="acTot" style="font-size:13px"></div>
  <div class="err" id="acErr" style="color:#c0392b;font-size:13px"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="acOk">Lançar acordo</button></div>`);
  const ler=()=>{ const vista=$('#acT').value==='vista', ent=!vista&&$('#acE').value==='sim';
    const n=Math.max(1,Math.min(240,Math.round(Number($('#acN').value)||1)));
    return {vista, ent, n, av:Number($('#acAV').value)||0, ad:$('#acAD').value, ev:ent?Number($('#acEV').value)||0:0, ed:$('#acED').value, v:Number($('#acV').value)||0, d:$('#acD').value}; };
  const total=a=>a.vista?a.av:a.ev+a.n*a.v;
  const mostra=(sel,on)=>document.querySelectorAll(sel).forEach(e=>e.style.display=on?'':'none');
  const tot=()=>{ const a=ler(), t=total(a);
    mostra('.acParc',!a.vista); mostra('.acVista',a.vista); mostra('.acEnt',a.ent); mostra('.acSemEnt',a.ent);
    const det=a.vista?'à vista':(a.ent?`entrada ${brl(a.ev)} + `:'')+`${a.n}× ${brl(a.v)}`;
    $('#acTot').innerHTML=`Total do acordo: <b>${brl(t)}</b> <span class="muted">(${det})</span>`+(p.valor_atual>0&&t>0&&t<p.valor_atual?` · desconto de ${brl(p.valor_atual-t)}`:''); };
  ['#acT','#acE','#acN','#acV','#acEV','#acAV'].forEach(s=>{ $(s).oninput=tot; $(s).onchange=tot; }); tot();
  $('#acOk').onclick = async () => {
    const a=ler(), err=m=>{ $('#acErr').textContent=m; };
    if(a.vista){ if(!(a.av>0)||!a.ad) return err('Informe o valor e o vencimento.'); }
    else {
      if(a.ent && (!(a.ev>0)||!a.ed)) return err('Informe o valor e o vencimento da entrada.');
      if(!(a.v>0)||!a.d) return err('Informe o valor da parcela e o vencimento da 1ª parcela.');
      if(a.ent && a.d<a.ed) return err('A 1ª parcela vence antes da entrada: confira as datas.');
    }
    let cat=S.categorias.find(c=>c.escopo==='pessoal'&&c.tipo==='despesa'&&/acordo/i.test(c.nome));
    if(!cat){ const ins=await q(sb.from('categorias').insert({escopo:'pessoal',tipo:'despesa',nome:'Acordos'}).select()); S.categorias=S.categorias.concat(ins); cat=ins[0]; }
    const g=uuid(), rows=[], base={escopo:'pessoal',tipo:'despesa',pago:false,conta_id:$('#acC').value||null,categoria_id:cat?.id||null,grupo_id:g};
    const desc='Acordo · '+p.instituicao;
    if(a.vista) rows.push({...base,descricao:desc+' (à vista)',valor:a.av,data:a.ad,vencimento:a.ad,parcela:null,total_parcelas:null});
    else {
      const tp=a.n+(a.ent?1:0), mult=tp>1;
      if(a.ent) rows.push({...base,descricao:desc+' (entrada)',valor:a.ev,data:a.ed,vencimento:a.ed,parcela:1,total_parcelas:tp});
      for(let i=0;i<a.n;i++){ const dt=addMeses(a.d,i), k=i+1+(a.ent?1:0); rows.push({...base,descricao:desc,valor:a.v,data:dt,vencimento:dt,parcela:mult?k:null,total_parcelas:mult?tp:null}); }
    }
    const ins=await q(sb.from('lancamentos').insert(rows).select()); S.lanc=ins.concat(S.lanc);
    const t=total(a), obs=a.vista?`acordo à vista: ${brl(t)}`:`acordo: ${a.ent?'entrada '+brl(a.ev)+' + ':''}${a.n}× ${brl(a.v)} = ${brl(t)}`;
    const u={situacao:'acordo',grupo_id:g,historico:histPas(p).concat([{d:hoje(),v:null,s:'acordo',de:p.situacao,obs}])};
    await gravarPas(id,u); Object.assign(p,u);
    fecharModal(); toast(a.vista?'Pagamento lançado em A pagar.':(a.ent?'Entrada + ':'')+a.n+' parcela(s) lançada(s) em A pagar.'); render();
  };
};

window.apagarHistPas = (id,i) => { const p=byId(S.passivos,id); if(!p) return;
  confirmar('Apagar esta linha do histórico?', async()=>{ const H=histPas(p).filter((_,k)=>k!==i); await gravarPas(id,{historico:H}); p.historico=H; formPassivo(id); }); };
