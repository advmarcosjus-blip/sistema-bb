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
      <td class="num"><b>${brl(saldoPas(p))}</b>${p.atualizado_em&&p.situacao!=='acordo'?`<br><span class="muted" style="font-size:11.5px">em ${fdata(p.atualizado_em)}</span>`:''}</td>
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
  ${pc.length?`<div class="muted" style="font-size:12.5px;margin-bottom:8px">Acordo: ${pc.length} parcela(s) em Lançamentos (${pc.filter(l=>l.pago).length} paga(s)). Para mudar valores ou datas, edite as parcelas em Lançamentos.</div>`:''}
  <div class="err" id="psErr" style="color:#c0392b;font-size:13px"></div>
  <div class="modal-actions">${id?'<button class="btn danger" id="psDel" style="margin-right:auto">Excluir</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="psOk">Salvar</button></div>`);
  $('#psOk').onclick = async () => {
    const inst=$('#psI').value.trim(); if(!inst){ $('#psErr').textContent='Informe a instituição.'; return; }
    const n=v=>v===''?null:Number(v);
    const row={instituicao:inst, descricao:$('#psD').value.trim()||null, valor_original:n($('#psVo').value), valor_atual:n($('#psVa').value)??0, atualizado_em:$('#psDt').value||null, situacao:$('#psS').value, prioridade:Number($('#psP').value), obs:$('#psO').value.trim()||null};
    if(id){ await q(sb.from('passivos').update(row).eq('id',id)); Object.assign(p,row); }
    else { const ins=await q(sb.from('passivos').insert(row).select()); S.passivos=(S.passivos||[]).concat(ins); }
    fecharModal(); toast('Salvo.'); render();
  };
  if(id) $('#psDel').onclick = () => confirmar(pc.length?'Excluir este item? As parcelas do acordo continuam em Lançamentos (exclua lá se quiser).':'Excluir este item?', async()=>{ await q(sb.from('passivos').delete().eq('id',id)); S.passivos=S.passivos.filter(x=>x.id!==id); render(); });
};

// acordo: gera as parcelas como despesas pessoais (A pagar) e marca o item como "em acordo"
window.acordoPassivo = id => {
  const p=byId(S.passivos,id), cs=S.contas.filter(c=>c.escopo==='pessoal'&&c.tipo!=='cartao'&&c.ativo);
  abrirModal(`<h3>Registrar acordo · ${esc(p.instituicao)}</h3>
  <p class="muted">As parcelas viram despesas em "A pagar", no Pessoal, e entram no painel no mês de cada uma.</p>
  <div class="fgrid">
    <label class="f"><span>Nº de parcelas</span><input id="acN" type="number" min="1" max="240" value="1"></label>
    <label class="f"><span>Valor de cada parcela (R$)</span><input id="acV" type="number" step="0.01" min="0" value="${p.valor_atual||''}"></label>
    <label class="f"><span>1º vencimento</span><input id="acD" type="date" min="2000-01-01" max="2100-12-31" value="${hoje()}"></label>
    <label class="f"><span>Pagar pela conta (opcional)</span><select id="acC"><option value="">—</option>${cs.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
  </div>
  <div class="muted" id="acTot" style="font-size:13px"></div>
  <div class="err" id="acErr" style="color:#c0392b;font-size:13px"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="acOk">Gerar parcelas</button></div>`);
  const tot=()=>{ const n=Math.max(1,Math.round(Number($('#acN').value)||1)), v=Number($('#acV').value)||0; $('#acTot').innerHTML=`Total do acordo: <b>${brl(n*v)}</b>`+(p.valor_atual>0&&n*v<p.valor_atual?` · desconto de ${brl(p.valor_atual-n*v)}`:''); };
  ['#acN','#acV'].forEach(s=>$(s).oninput=tot); tot();
  $('#acOk').onclick = async () => {
    const n=Math.max(1,Math.min(240,Math.round(Number($('#acN').value)||1))), v=Number($('#acV').value), d=$('#acD').value;
    if(!(v>0) || !d){ $('#acErr').textContent='Informe o valor da parcela e o 1º vencimento.'; return; }
    let cat=S.categorias.find(c=>c.escopo==='pessoal'&&c.tipo==='despesa'&&/acordo/i.test(c.nome));
    if(!cat){ const ins=await q(sb.from('categorias').insert({escopo:'pessoal',tipo:'despesa',nome:'Acordos'}).select()); S.categorias=S.categorias.concat(ins); cat=ins[0]; }
    const g=uuid(), rows=[];
    for(let i=0;i<n;i++){ const dt=addMeses(d,i); rows.push({escopo:'pessoal',tipo:'despesa',descricao:'Acordo · '+p.instituicao,valor:v,data:dt,vencimento:dt,pago:false,conta_id:$('#acC').value||null,categoria_id:cat?.id||null,grupo_id:n>1?g:g,parcela:n>1?i+1:null,total_parcelas:n>1?n:null}); }
    const ins=await q(sb.from('lancamentos').insert(rows).select()); S.lanc=ins.concat(S.lanc);
    const u={situacao:'acordo',grupo_id:g}; await q(sb.from('passivos').update(u).eq('id',id)); Object.assign(p,u);
    fecharModal(); toast(n+' parcela(s) lançada(s) em A pagar.'); render();
  };
};
