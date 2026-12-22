/* =====================================================================
   AGENDA (lista, dia, semana, mês)
   ===================================================================== */
const COR_EV = {prazo:'#d4a017', audiencia:'#c62828', impulso:'#b26b00', reuniao:'#1f5f8b', diligencia:'#00897b', outro:'#5f6670', google:'#4285f4'};
/* ---------- Google Agenda (só leitura): eventos lidos pelo servidor a partir do endereço secreto iCal ---------- */
const GOOG = {ev:[], em:0, erro:'', nome:'', carregando:false};
const googleVisivel = () => lsGet('fbb_ag_google','1')!=='0';   // mostrar ou ocultar os eventos do Google (lembrado no aparelho)
window.agGoogle = v => { lsSet('fbb_ag_google', v?'1':'0'); if(!v && AG.tipo==='google') AG.tipo=''; VIEWS.p_agenda(); };
const googleUrl = () => (window.lerPref && lerPref('google_ics')) || '';
async function carregarGoogle(forcar){
  const url=googleUrl(); if(!url){ GOOG.ev=[]; GOOG.erro=''; return; }
  if(GOOG.carregando || (!forcar && Date.now()-GOOG.em < 10*60*1000)) return;
  GOOG.carregando=true;
  try{ const { data:{session} } = await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL+'/functions/v1/google-agenda',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session?.access_token||''),apikey:SUPABASE_ANON_JWT},body:JSON.stringify({url})});
    const j=await r.json().catch(()=>({erro:r.status===404?'A função "google-agenda" ainda não foi publicada no Supabase.':'Falha de comunicação.'}));
    if(!r.ok||j.erro) throw new Error(j.erro||('Erro '+r.status));
    GOOG.ev=(j.eventos||[]).map((e,i)=>({...e, id:'g'+i, google:true, tipo:'google', descricao:e.descricao||''})); GOOG.nome=j.nome||''; GOOG.erro=''; GOOG.em=Date.now();
  }catch(e){ GOOG.erro=e.message||String(e); GOOG.em=Date.now(); }
  finally{ GOOG.carregando=false; if(S.view==='p_agenda') VIEWS.p_agenda(); }
}
setInterval(()=>{ if(S.view==='p_agenda' && googleUrl() && !document.hidden) carregarGoogle(); }, 5*60*1000);
const txtGoogle = s => String(s||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
window.verGoogle = id => { const e=GOOG.ev.find(x=>x.id===id); if(!e) return;
  abrirModal(`<h3>${esc(e.titulo)}</h3><p><span class="pill" style="background:#4285f422;color:#1a56c4;border:1px solid #4285f466">Google Agenda</span></p>
    <p>${DIAS_SEM[new Date(e.data+'T12:00').getDay()]}, ${fdata(e.data)}${e.hora?` · ${e.hora}${e.hora_fim?' às '+e.hora_fim:''}`:' · dia todo'}${e.local?`<br><span class="muted">📍 ${esc(e.local)}</span>`:''}</p>
    ${e.descricao?`<div class="card" style="white-space:pre-line;font-size:13.5px;background:#f8fafc;max-height:40vh;overflow:auto">${esc(txtGoogle(e.descricao))}</div>`:''}
    <p class="muted" style="font-size:12.5px">Evento do Google Agenda: para mudar ou apagar, use o próprio Google Agenda. Aqui ele aparece só para consulta.</p>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button></div>`); };
window.cfgGoogle = () => { const url=googleUrl();
  abrirModal(`<h3>Google Agenda</h3>
    <p class="muted" style="margin-top:0;font-size:13px">Os eventos do seu Google Agenda aparecem aqui na Agenda, em azul, só para consulta. Eles são atualizados a cada poucos minutos. Mudanças feitas no Google podem levar algum tempo para aparecer.</p>
    <ol style="font-size:13px;padding-left:18px;margin:0 0 12px;line-height:1.55">
      <li>No computador, abra o Google Agenda › ⚙ Configurações.</li>
      <li>À esquerda, em <b>Configurações das minhas agendas</b>, clique na agenda que quer trazer.</li>
      <li>Desça até <b>Integrar agenda</b> e copie o <b>Endereço secreto no formato iCal</b> (termina em <i>basic.ics</i>).</li>
      <li>Cole abaixo e salve.</li></ol>
    <label class="f"><span>Endereço secreto no formato iCal</span><input id="gUrl" type="password" autocomplete="off" value="${esc(url)}" placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"></label>
    <p class="muted" style="font-size:12px;margin-top:-4px">Esse link dá acesso de leitura à agenda: não compartilhe. Fica guardado só no seu usuário.${url?' Se ele vazar, gere outro no Google (botão "Redefinir") e cole o novo aqui.':''}</p>
    ${url?`<p style="font-size:13px">${GOOG.erro?`<span class="neg">⚠ ${esc(GOOG.erro)}</span>`:GOOG.em?`✅ Conectado${GOOG.nome?' a "'+esc(GOOG.nome)+'"':''}: ${GOOG.ev.length} evento(s) lidos · atualizado às ${new Date(GOOG.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'Ainda não lido.'}</p>`:''}
    <div class="err" id="gErr"></div>
    <div class="modal-actions">${url?'<button class="btn danger" id="gDel" style="margin-right:auto">Desconectar</button>':''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="gOk">Salvar e ler agora</button></div>`, {medio:true});
  $('#gOk').onclick=async()=>{ const u=$('#gUrl').value.trim();
    if(!/^https:\/\/calendar\.google\.com\/calendar\/ical\/.+\.ics$/.test(u)){ $('#gErr').textContent='Cole o "Endereço secreto no formato iCal" do Google Agenda (começa com https://calendar.google.com/calendar/ical/ e termina em .ics).'; return; }
    const b=$('#gOk'); b.disabled=true; b.textContent='Lendo...'; await salvarPref('google_ics',u); GOOG.em=0; await carregarGoogle(true);
    if(GOOG.erro){ b.disabled=false; b.textContent='Salvar e ler agora'; $('#gErr').textContent=GOOG.erro; return; }
    fecharModal(); toast(`Google Agenda conectado: ${GOOG.ev.length} evento(s).`); };
  if($('#gDel')) $('#gDel').onclick=async()=>{ await salvarPref('google_ics',''); GOOG.ev=[]; GOOG.erro=''; GOOG.em=0; fecharModal(); toast('Google Agenda desconectado.'); VIEWS.p_agenda(); };
};
const DIAS_SEM = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MESES_N = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const AG_KEY = matchMedia('(max-width:700px)').matches ? 'fbb_ag_modo_m' : 'fbb_ag_modo';
Object.assign(AG, {modo: lsGet(AG_KEY, AG_KEY==='fbb_ag_modo_m'?'lista':'mes'), ref: hoje(), busca:'', proc:''}, AG);
function agEventos(){
  let E=S.eventos.concat(AG.proc||!googleVisivel()?[]:GOOG.ev); if(AG.tipo) E=E.filter(e=>e.tipo===AG.tipo);
  if(!AG.concluidos) E=E.filter(e=>!e.concluido);
  if(AG.proc) E=E.filter(e=>e.processo_id===AG.proc || e.cliente_id===AG.proc);
  if(AG.busca){ const b=AG.busca.toLowerCase(); E=E.filter(e=>{ const p=byId(S.processos,e.processo_id); return (e.titulo+' '+textoPuro(e.descricao)+' '+(e.local||'')+' '+(p?.numero||'')+' '+nomeCli(e.cliente_id||p?.cliente_id)).toLowerCase().includes(b); }); }
  return E.sort((a,b)=>(a.data+(a.hora||'')).localeCompare(b.data+(b.hora||'')));
}
const chipEv = e => { const c=COR_EV[e.tipo]||'#5f6670', atras=!e.google&&!e.concluido&&e.data<hoje();
  return `<div onclick="event.stopPropagation();${e.google?`verGoogle('${e.id}')`:pode('agenda','editar')?`formEvento('${e.id}')`:''}" title="${esc(e.titulo)}" style="cursor:pointer;font-size:11.5px;line-height:1.3;padding:2px 5px;margin-top:2px;border-radius:4px;background:${c}22;border-left:3px solid ${c};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${e.concluido?'text-decoration:line-through;opacity:.6':''}">${atras?'<b style="color:#c62828">⚠</b> ':''}${e.hora?'<b>'+e.hora.slice(0,5)+'</b> ':''}${esc(e.titulo)}</div>`; };
const inicioSemana = iso => { const d=new Date(iso+'T12:00'); d.setDate(d.getDate()-d.getDay()); return isoDe(d); };
window.agNav = dir => { const d=new Date(AG.ref+'T12:00');
  if(dir===0) AG.ref=hoje(); else if(AG.modo==='mes'){ d.setDate(1); d.setMonth(d.getMonth()+dir); AG.ref=isoDe(d); } else { d.setDate(d.getDate()+dir*(AG.modo==='semana'?7:1)); AG.ref=isoDe(d); }
  VIEWS.p_agenda(); };
window.agModo = m => { AG.modo=m; lsSet(AG_KEY,m); VIEWS.p_agenda(); };
window.agDia = iso => { AG.ref=iso; AG.modo='dia'; VIEWS.p_agenda(); };
window.agNovo = iso => { if(pode('agenda','editar')) formEvento(null,{data:iso}); };
// feriado forense ou recesso no dia (mesma lista usada no cálculo dos prazos)
const marcaDia = (iso, curto) => { const f=window.nomeFeriado?nomeFeriado(iso):'';
  if(f) return `<div title="Feriado: ${esc(f)} (não conta nos prazos)" style="font-size:10.5px;font-weight:600;color:#9a3412;background:#ffedd5;border-radius:4px;padding:1px 5px;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">🎌 ${esc(f)}</div>`;
  if(window.ehRecesso && ehRecesso(iso)) return `<div title="Recesso forense de 20/12 a 20/01: prazos suspensos" style="font-size:10.5px;color:#6b7280;background:#f1f5f9;border-radius:4px;padding:1px 5px;margin:2px 0;white-space:nowrap">${curto?'recesso':'Recesso forense · prazos suspensos'}</div>`;
  return ''; };
VIEWS.p_agenda = () => {
  if(googleUrl() && !GOOG.em) carregarGoogle();
  const E=agEventos(), h=hoje(), ref=new Date(AG.ref+'T12:00');
  let titulo='', corpo='';
  const porDia = iso => E.filter(e=>e.data===iso);
  if(AG.modo==='mes'){
    titulo = MESES_N[ref.getMonth()]+' de '+ref.getFullYear(); titulo=titulo[0].toUpperCase()+titulo.slice(1);
    const ini=new Date(ref.getFullYear(),ref.getMonth(),1,12); ini.setDate(1-ini.getDay());
    let cel=''; for(let i=0;i<42;i++){ const d=new Date(ini); d.setDate(ini.getDate()+i); const iso=isoDe(d), fora=d.getMonth()!==ref.getMonth(), ev=porDia(iso);
      if(i===35 && fora) break;
      cel+=`<div ondblclick="agNovo('${iso}')" style="min-height:96px;padding:4px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:${iso===h?'#fff8e1':fora?'#fafbfc':'#fff'};${iso===h?'box-shadow:inset 0 0 0 2px #f0c36d;':''}overflow:hidden">
        <div style="font-size:12px;font-weight:600;cursor:pointer;${iso===h?'background:#1f5f8b;color:#fff;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center':fora?'color:#b0b5bc':''}" onclick="agDia('${iso}')">${d.getDate()}</div>${fora?'':marcaDia(iso,true)}
        ${ev.slice(0,4).map(chipEv).join('')}${ev.length>4?`<div class="muted" style="font-size:11px;cursor:pointer" onclick="agDia('${iso}')">+${ev.length-4} mais</div>`:''}</div>`; }
    corpo = `<div class="card" style="padding:0;overflow:hidden"><div style="display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid var(--line);background:#f6f7f9">${DIAS_SEM.map(d=>`<div style="padding:6px;font-size:12px;font-weight:600;color:var(--ink2);text-align:center">${d}</div>`).join('')}</div><div style="display:grid;grid-template-columns:repeat(7,1fr)">${cel}</div></div><p class="muted" style="font-size:12px">Clique no dia para ver o dia inteiro; clique duas vezes num dia para criar um compromisso.</p>`;
  } else if(AG.modo==='semana'){
    const ini=inicioSemana(AG.ref), dias=[...Array(7)].map((_,i)=>addDias(ini,i));
    titulo = fdata(dias[0])+' a '+fdata(dias[6]);
    corpo = `<div class="card" style="padding:0;overflow:auto"><div style="display:grid;grid-template-columns:repeat(7,minmax(130px,1fr))">${dias.map((iso,i)=>{ const ev=porDia(iso);
      return `<div style="border-right:1px solid var(--line);min-height:60vh;${iso===h?'background:#fff8e1;box-shadow:inset 0 0 0 2px #f0c36d':''}" ondblclick="agNovo('${iso}')"><div style="padding:8px;border-bottom:1px solid var(--line);text-align:center;cursor:pointer;background:${iso===h?'#fdecb5':'#f6f7f9'}" onclick="agDia('${iso}')"><div style="font-size:12px;color:var(--ink2)">${DIAS_SEM[i]}</div><div style="font-size:20px;font-weight:700;${iso===h?'color:#1f5f8b':''}">${+iso.slice(8)}</div></div><div style="padding:4px">${marcaDia(iso,true)}${ev.map(chipEv).join('')||''}</div></div>`; }).join('')}</div></div>`;
  } else if(AG.modo==='dia'){
    const ev=porDia(AG.ref); titulo = DIAS_SEM[ref.getDay()]+', '+fdata(AG.ref);
    const sem=ev.filter(e=>!e.hora), com=ev.filter(e=>e.hora);
    corpo = `<div class="card">${marcaDia(AG.ref)?`<div style="margin-bottom:10px;max-width:420px">${marcaDia(AG.ref)}</div>`:''}${sem.length?`<h3>Dia todo / sem horário</h3>${sem.map(itemEvento).join('')}`:''}
      ${com.length?`<h3 style="${sem.length?'margin-top:14px':''}">Com horário</h3>${com.map(itemEvento).join('')}`:''}
      ${!ev.length?'<div class="empty">Nada neste dia.</div>':''}
      ${pode('agenda','editar')?`<div style="margin-top:10px"><button class="btn sm pri" onclick="agNovo('${AG.ref}')">+ Compromisso neste dia</button></div>`:''}</div>`;
  } else {
    const pend=E.filter(e=>!e.concluido);
    const grupos=[['Atrasados',pend.filter(e=>e.data<h&&!e.google),'late'],['Hoje',pend.filter(e=>e.data===h),''],['Próximos 7 dias',pend.filter(e=>e.data>h&&diasEntre(h,e.data)<=7),''],['Mais adiante',pend.filter(e=>diasEntre(h,e.data)>7),'']];
    const conc=E.filter(e=>e.concluido).sort((a,b)=>b.data.localeCompare(a.data));
    titulo='Lista';
    corpo = grupos.map(([t,arr,cls])=>arr.length?`<div class="card" style="margin-bottom:14px;${cls?'border-color:#f3c1c1':''}"><h3 class="${cls?'neg':''}">${t} (${arr.length})</h3>${arr.map(itemEvento).join('')}</div>`:'').join('') || '<div class="card empty">Nenhum compromisso pendente.</div>';
    if(AG.concluidos) corpo+=`<div class="card"><h3>Concluídos (${conc.length})</h3>${conc.slice(0,200).map(itemEvento).join('')||'<div class="empty">Nenhum.</div>'}</div>`;
  }
  const procs=S.processos.filter(p=>S.eventos.some(e=>e.processo_id===p.id)).sort((a,b)=>nomeCli(a.cliente_id).localeCompare(nomeCli(b.cliente_id)));
  const nF=(AG.tipo?1:0)+(AG.proc?1:0)+(AG.concluidos?1:0);
  $('#view').innerHTML = `<div class="filters">
    <div class="seg">${[['dia','Dia'],['semana','Semana'],['mes','Mês'],['lista','Lista']].map(([k,v])=>`<button class="${AG.modo===k?'on':''}" onclick="agModo('${k}')">${v}</button>`).join('')}</div>
    ${AG.modo!=='lista'?`<button class="btn" onclick="agNav(0)">Hoje</button><button class="btn" onclick="agNav(-1)">‹</button><button class="btn" onclick="agNav(1)">›</button>`:''}
    <b style="font-size:15px">${esc(titulo)}</b><span class="grow"></span>
    <input id="agB" placeholder="Buscar na agenda..." value="${esc(AG.busca)}" style="min-width:200px">
    <button class="btn" onclick="cfgLembretes()" title="E-mail, notificação no celular/computador e WhatsApp">🔔 Lembretes</button><button class="btn" onclick="cfgGoogle()" title="Mostrar aqui os eventos do seu Google Agenda">${googleUrl()?(GOOG.erro?'⚠ ':'')+'Google Agenda':'Conectar Google Agenda'}</button>${googleUrl()?`<label class="chk" style="margin:0 6px;align-self:center;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap" title="Esconde ou mostra os eventos do Google nesta agenda"><input type="checkbox" ${googleVisivel()?'':'checked'} onchange="agGoogle(!this.checked)"> Ocultar agenda Google</label>`:''}<button class="btn" onclick="exportarIcs()" title="Arquivo para importar no Google Agenda, Outlook ou celular">Exportar para Google / Outlook</button></div>
  ${caixaFiltros('agenda', `<div class="card no-print" style="margin-bottom:14px"><div class="filters" style="margin:0">
    <div class="seg"><button class="${!AG.tipo?'on':''}" onclick="AG.tipo='';VIEWS.p_agenda()">Tudo</button>${Object.entries(TIPOS_EV).concat(GOOG.ev.length&&googleVisivel()?[['google','Google']]:[]).map(([k,v])=>`<button class="${AG.tipo===k?'on':''}" onclick="AG.tipo='${k}';VIEWS.p_agenda()"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${COR_EV[k]};margin-right:4px"></span>${esc(v)}</button>`).join('')}</div>
    <select id="agP"><option value="">Todos os processos</option>${procs.map(p=>`<option value="${p.id}" ${AG.proc===p.id?'selected':''}>${esc(nomeCli(p.cliente_id))} · ${esc(p.numero||p.acao||'')}</option>`).join('')}</select>
    <label class="chk" style="margin:0"><input type="checkbox" ${AG.concluidos?'checked':''} onchange="AG.concluidos=this.checked;VIEWS.p_agenda()"> Mostrar concluídos</label>
</div></div>`, nF)}
  ${corpo}`;
  $('#agP').onchange=()=>{ AG.proc=$('#agP').value; VIEWS.p_agenda(); };
  let t; $('#agB').oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ AG.busca=$('#agB').value; VIEWS.p_agenda(); const n=$('#agB'); n.focus(); n.setSelectionRange(n.value.length,n.value.length); },300); };
};
/* Google Agenda: link para um compromisso e arquivo .ics com todos */
function googleLink(e){
  const p=byId(S.processos,e.processo_id), d=e.data.replace(/-/g,'');
  let dates; if(e.hora){ const [hh,mm]=e.hora.slice(0,5).split(':').map(Number); const fim=new Date(2000,0,1,hh+1,mm); dates=`${d}T${e.hora.slice(0,5).replace(':','')}00/${d}T${String(fim.getHours()).padStart(2,'0')}${String(fim.getMinutes()).padStart(2,'0')}00`; }
  else { dates=`${d}/${addDias(e.data,1).replace(/-/g,'')}`; }
  const det=[nomeTipoEv(e.tipo), p?('Processo '+(p.numero||'')+' · '+nomeCli(p.cliente_id)):e.cliente_id?'Cliente: '+nomeCli(e.cliente_id):'', textoPuro(e.descricao)].filter(Boolean).join('\n');
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(e.titulo)+'&dates='+dates+'&ctz=America/Sao_Paulo&details='+encodeURIComponent(det)+(e.local?'&location='+encodeURIComponent(e.local):'');
}
window.exportarIcs = () => {
  const E=agEventos().filter(e=>!e.concluido&&!e.google); if(!E.length){ toast('Nada para exportar com esses filtros.'); return; }
  const escI=s=>String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  const linhas=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Barbosa e Biondi Advogados//Agenda//PT','CALSCALE:GREGORIAN','X-WR-TIMEZONE:America/Sao_Paulo'];
  E.forEach(e=>{ const p=byId(S.processos,e.processo_id), d=e.data.replace(/-/g,'');
    linhas.push('BEGIN:VEVENT','UID:'+e.id+'@financas-bb','DTSTAMP:'+stamp);
    if(e.hora){ const [hh,mm]=e.hora.slice(0,5).split(':').map(Number), fim=new Date(2000,0,1,hh+1,mm); linhas.push('DTSTART;TZID=America/Sao_Paulo:'+d+'T'+e.hora.slice(0,5).replace(':','')+'00','DTEND;TZID=America/Sao_Paulo:'+d+'T'+String(fim.getHours()).padStart(2,'0')+String(fim.getMinutes()).padStart(2,'0')+'00'); }
    else linhas.push('DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+addDias(e.data,1).replace(/-/g,''));
    linhas.push('SUMMARY:'+escI((nomeTipoEv(e.tipo)?nomeTipoEv(e.tipo)+': ':'')+e.titulo), 'DESCRIPTION:'+escI([p?('Processo '+(p.numero||'')+' · '+nomeCli(p.cliente_id)):e.cliente_id?'Cliente: '+nomeCli(e.cliente_id):'', textoPuro(e.descricao)].filter(Boolean).join('\n')));
    if(e.local) linhas.push('LOCATION:'+escI(e.local));
    linhas.push('END:VEVENT'); });
  linhas.push('END:VCALENDAR');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([linhas.join('\r\n')],{type:'text/calendar'})); a.download='agenda-financas-bb.ics'; a.click();
  toast(E.length+' compromisso(s) exportado(s). No Google Agenda: Configurações › Importar.');
};
window.concluirComConfirma = (id, el) => {
  const ok=el.checked; el.checked=!ok; const e=byId(S.eventos,id);
  if(!ok) return confirmar(`Reabrir: "${e?.titulo||'compromisso'}"?`, ()=>concluirEvento(id,false), '↺ Reabrir', 'pri');
  // finalizar: confirma e pede a data em que a tarefa foi concluída (hoje, se não mudar)
  abrirModal(`<h3>Finalizar tarefa</h3><p>Você finalizou a tarefa "<b>${esc(e?.titulo||'compromisso')}</b>"?</p>
    <label class="f" style="max-width:220px"><span>Data da conclusão</span><input type="date" id="cvData" value="${hoje()}" max="${hoje()}"></label><div class="err" id="cvErr"></div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="cvOk">✓ Sim, finalizei</button></div>`);
  $('#cvOk').onclick=async()=>{ const d=$('#cvData').value; if(!dataValida(d)||d>hoje()){ $('#cvErr').textContent='Informe uma data válida, até hoje.'; return; }
    $('#cvOk').disabled=true; await concluirEvento(id,true,d); fecharModal(); };
};
// data da conclusão: hoje grava a hora atual; outro dia grava aquele dia
const conclusaoEm = d => !d || d===hoje() ? new Date().toISOString() : new Date(d+'T12:00:00').toISOString();
window.concluirEvento = async (id, ok, dataConc) => {
  const e=byId(S.eventos,id); const upd={concluido:ok, concluido_em: ok?conclusaoEm(dataConc):null};
  await q(sb.from('eventos').update(upd).eq('id',id)); Object.assign(e,upd); toast(ok?'Concluído.':'Reaberto.'); render();
  if(ok) registrarAto('evento_concluido',{unico:true, ref_id:id, data:upd.concluido_em, processo_id:e.processo_id, cliente_id:e.cliente_id||byId(S.processos,e.processo_id)?.cliente_id, descricao:e.titulo});
  else desfazerAto('evento_concluido', id);
};
// dias úteis forenses: pula fins de semana, feriados e o recesso de 20/12 a 20/01 (mesma regra das publicações)
function somarDiasUteis(iso, n){ let d=iso; for(let i=0;i<n;i++) d=proxUtil(d); return d; }
const LEMB_OPC=[[0,'Na hora'],[60,'1 hora antes'],[1440,'1 dia antes'],[4320,'3 dias antes'],[10080,'1 semana antes']];
const b64u=s=>{ const p='='.repeat((4-s.length%4)%4), r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(r,c=>c.charCodeAt(0)); };
async function pushAtual(){ try{ if(!('serviceWorker' in navigator)||!('PushManager' in window)) return null; const r=await navigator.serviceWorker.ready; return await r.pushManager.getSubscription(); }catch(_){ return null; } }
window.cfgLembretes = async () => {
  const uid=(await sb.auth.getUser()).data.user; const {data:cfg}=await sb.from('lembrete_config').select('*').eq('user_id',uid.id).maybeSingle(); const c=cfg||{};
  const suporta=('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window); const sub=await pushAtual();
  const {data:aps}=await sb.from('push_assinaturas').select('id'); const nAps=(aps||[]).length;
  abrirModal(`<h3>🔔 Lembretes da agenda</h3>
  <p class="muted" style="margin-top:0;font-size:13px">O sistema verifica a agenda a cada 5 minutos e avisa conforme os lembretes de cada compromisso (padrão: 1 dia antes). Compromissos concluídos não geram aviso.</p>
  <div class="card" style="margin-bottom:10px"><label class="chk" style="margin:0 0 8px"><input type="checkbox" id="lcEmA" ${c.email_ativo!==false?'checked':''}> <b>E-mail</b></label>
    <label class="f" style="margin:0"><span>Enviar para</span><input id="lcEm" type="email" value="${esc(c.email||uid.email||'')}"></label></div>
  <div class="card" style="margin-bottom:10px"><label class="chk" style="margin:0 0 8px"><input type="checkbox" id="lcPuA" ${c.push_ativo!==false?'checked':''}> <b>Notificação no celular / computador</b></label>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px">${!suporta?'Este navegador não aceita notificações. No iPhone, primeiro adicione o sistema à Tela de Início (Compartilhar › Adicionar à Tela de Início) e abra por lá.':sub?'✅ Ativada neste aparelho.':'Ainda não ativada neste aparelho.'} Aparelhos com notificação: <b>${nAps}</b>. Ative em cada aparelho (celular e computador) abrindo o sistema nele.</div>
    ${suporta?`<button class="btn sm" id="lcPuB">${sub?'Desativar neste aparelho':'Ativar neste aparelho'}</button>`:''}</div>
  <div class="card" style="margin-bottom:10px"><label class="chk" style="margin:0 0 8px"><input type="checkbox" id="lcWaA" ${c.whatsapp_ativo?'checked':''}> <b>WhatsApp</b> <span class="muted" style="font-size:12px">(CallMeBot, gratuito e não oficial; só para o seu número)</span></label>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px">Para ativar: 1) abra <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noopener">a página do CallMeBot</a> e salve nos contatos o número do robô que aparece lá; 2) mande pelo WhatsApp a mensagem <b>I allow callmebot to send me messages</b>; 3) cole abaixo a chave (apikey) que o robô responder.</div>
    <div class="fgrid"><label class="f"><span>Seu número no WhatsApp (com +55 e DDD)</span><input id="lcWaF" value="${esc(c.whatsapp_fone||'')}" placeholder="+55 38 9..."></label><label class="f"><span>Chave (apikey) do CallMeBot</span><input id="lcWaK" type="password" autocomplete="off" value="${esc(c.whatsapp_chave||'')}"></label></div></div>
  <div class="err" id="lcErr"></div><div id="lcRes" class="muted" style="font-size:13px"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn" id="lcTeste">Salvar e enviar teste</button><button class="btn pri" id="lcOk">Salvar</button></div>`,{medio:true});
  const salvar=async()=>{ $('#lcErr').textContent=''; const row={user_id:uid.id,email:$('#lcEm').value.trim()||null,email_ativo:$('#lcEmA').checked,push_ativo:$('#lcPuA').checked,whatsapp_fone:$('#lcWaF').value.trim()||null,whatsapp_chave:$('#lcWaK').value.trim()||null,whatsapp_ativo:$('#lcWaA').checked,updated_at:new Date().toISOString()};
    if(row.whatsapp_ativo && (!row.whatsapp_fone||!row.whatsapp_chave)){ $('#lcErr').textContent='Para o WhatsApp, informe o número e a chave do CallMeBot.'; return false; }
    const {error}=await sb.from('lembrete_config').upsert(row); if(error){ $('#lcErr').textContent='Erro ao salvar: '+error.message; return false; } modalSujo=false; return true; };
  $('#lcOk').onclick=async()=>{ if(await salvar()){ fecharModal(); toast('Lembretes salvos.'); } };
  $('#lcTeste').onclick=async()=>{ if(!await salvar()) return; const b=$('#lcTeste'); b.disabled=true; b.textContent='Enviando...';
    try{ const {data,error}=await sb.functions.invoke('lembretes',{body:{acao:'teste'}}); if(error) throw error; const r=data.resultado||{}, nome={email:'E-mail',push:'Notificação',whatsapp:'WhatsApp'};
      $('#lcRes').innerHTML=Object.entries(r).map(([k,v])=>`${nome[k]||k}: ${v==='ok'?'✅ enviado':'⚠ '+esc(v)}`).join('<br>'); }
    catch(e){ $('#lcErr').textContent='Falha no teste: '+(e.message||e); } finally{ b.disabled=false; b.textContent='Salvar e enviar teste'; } };
  if($('#lcPuB')) $('#lcPuB').onclick=async()=>{ const b=$('#lcPuB'); b.disabled=true; $('#lcErr').textContent='';
    try{ const atual=await pushAtual();
      if(atual){ await sb.from('push_assinaturas').delete().eq('endpoint',atual.endpoint); await atual.unsubscribe(); toast('Notificação desativada neste aparelho.'); cfgLembretes(); return; }
      const perm=await Notification.requestPermission(); if(perm!=='granted') throw new Error('Permissão de notificação negada. Libere nas configurações do navegador.');
      const {data,error}=await sb.functions.invoke('lembretes',{body:{acao:'chave'}}); if(error||!data?.chave) throw new Error(error?.message||'chave não recebida');
      const reg=await navigator.serviceWorker.ready; const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(data.chave)}); const j=s.toJSON();
      const ap=(/iphone|ipad/i.test(navigator.userAgent)?'iPhone':/android/i.test(navigator.userAgent)?'Android':/mac/i.test(navigator.userAgent)?'Mac':/win/i.test(navigator.userAgent)?'Windows':'Outro');
      const {error:e2}=await sb.from('push_assinaturas').upsert({user_id:uid.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,aparelho:ap},{onConflict:'endpoint'}); if(e2) throw e2;
      toast('Notificação ativada neste aparelho.'); cfgLembretes();
    }catch(e){ $('#lcErr').textContent=e.message||String(e); b.disabled=false; } };
};
window.formEvento = (id, pre={}) => {
  const e = id ? byId(S.eventos,id) : Object.assign({tipo:'prazo',titulo:'',data:hoje(),hora:'',local:'',descricao:'',processo_id:'',cliente_id:''}, pre);
  const procs = S.processos.filter(p=>!['arquivado','encerrado'].includes(p.status)||p.id===e.processo_id).sort((a,b)=>nomeCli(a.cliente_id).localeCompare(nomeCli(b.cliente_id)));
  abrirModal(`<h3>${id?'Editar':'Novo'} compromisso${e.concluido?' <span class="pill ok" style="font-size:12px;vertical-align:middle">Concluído</span>':''}</h3>
  <div class="fgrid">
    <label class="f"><span>Tipo</span><select id="eTipo">${Object.entries(TIPOS_EV).concat(e.tipo&&!TIPOS_EV[e.tipo]?[[e.tipo,nomeTipoEv(e.tipo)]]:[]).map(([k,v])=>`<option value="${esc(k)}" ${e.tipo===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
    <label class="f"><span>Cliente (opcional)</span><input id="eCli" list="dlECli" autocomplete="off" placeholder="Digite para buscar" value="${esc(nomeCliPuro(e.cliente_id||byId(S.processos,e.processo_id)?.cliente_id))}"><datalist id="dlECli">${S.clientes.filter(c=>c.ativo!==false||c.id===e.cliente_id).map(c=>`<option value="${esc(c.nome)}">`).join('')}</datalist></label>
    <label class="f s2"><span>Processo (opcional)</span><select id="eProc"></select></label>
    <label class="f s2 ${e.processo_id?'':'hidden'}" id="eNumW"><span>Nº do processo</span><button type="button" id="eNum" class="btn" title="Clique para copiar" style="width:100%;justify-content:space-between;display:flex;font-family:ui-monospace,Consolas,monospace;font-size:14px;background:#f4f7fc"><span id="eNumT"></span><span class="muted" id="eNumC" style="font-family:system-ui;font-size:12px">📋 copiar</span></button></label>
    <label class="f s2"><span>Título</span><input id="eTit" value="${esc(e.titulo)}" placeholder="Ex.: Apresentar contrarrazões"></label>
    <label class="f"><span>Data</span><input id="eData" type="date" value="${e.data}"></label>
    <label class="f"><span>Hora</span><input id="eHora" type="time" value="${(e.hora||'').slice(0,5)}"></label>
    ${!id?`<div class="s2 muted" style="margin:-4px 0 10px;font-size:12.5px">Calcular prazo: <input id="eDU" type="number" min="1" style="width:60px;padding:4px 6px;border:1px solid var(--line);border-radius:6px"> dias úteis a partir de <input id="eBase" type="date" value="${hoje()}" style="padding:4px 6px;border:1px solid var(--line);border-radius:6px"> <button class="btn sm" type="button" id="eCalc">Calcular</button> <span id="eCalcR"></span><br>Conta só sábados e domingos; confira feriados e suspensões do tribunal.</div>`:''}
    <label class="f s2"><span>Local / link</span><input id="eLoc" value="${esc(e.local||'')}"></label>
    <div class="f s2"><span style="display:block;font-size:12.5px;color:var(--ink2);margin-bottom:4px">🔔 Lembretes <a style="cursor:pointer;text-decoration:underline;font-size:12px" onclick="cfgLembretes()">configurar canais</a></span><div style="display:flex;gap:6px 14px;flex-wrap:wrap">${LEMB_OPC.map(([m,t])=>`<label class="chk" style="margin:0"><input type="checkbox" class="eLemb" value="${m}" ${(e.lembretes||[1440]).includes(m)?'checked':''}> ${t}</label>`).join('')}</div><small class="muted" style="font-size:12px">Sem hora marcada, o horário de referência é 7h do dia.</small></div>
    <label class="f s2"><span>Descrição</span><textarea id="eDesc" rows="3" data-rico>${esc(e.descricao||'')}</textarea></label>
  </div><div class="err" id="eErr"></div>
  <div id="eConfirma" class="hidden" style="background:#eaf6ee;border:1px solid #9fd3b2;border-radius:8px;padding:10px 12px;margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b class="grow">Você finalizou esta tarefa?</b><label style="display:flex;align-items:center;gap:6px;font-size:13px">Concluída em <input type="date" id="eConcData" value="${hoje()}" max="${hoje()}"></label><button class="btn sm" id="eConfNao">Não</button><button class="btn sm" id="eConfSim" style="background:#1e7d4f;color:#fff;border-color:#1e7d4f">✓ Sim, finalizei</button></div>
  <div class="modal-actions">${id&&pode('agenda','excluir')?'<button class="btn danger" id="eDel" style="margin-right:auto">Excluir</button>':''}${id?`<a class="btn" target="_blank" rel="noopener" href="${googleLink(e)}" ${id&&pode('agenda','excluir')?'':'style="margin-right:auto"'}>📅 Google Agenda</a>`:''}<button class="btn" onclick="fecharModal()">Cancelar</button>${id&&pode('agenda','editar')?`<button class="btn" id="eConc">${e.concluido?'↺ Reabrir':'✓ Concluir'}</button>`:''}<button class="btn pri" id="eOk">Salvar</button></div>`,{medio:true});
  // cliente e processo: o processo é opcional; escolhido o cliente, a lista mostra só os processos dele
  const cliDe=()=>{ const v=$('#eCli').value.trim(); return v ? S.clientes.find(c=>c.nome===v) || S.clientes.find(c=>c.nome.toLowerCase()===v.toLowerCase()) : null; };
  const listaProc=sel=>{ const c=cliDe(), P=c?procs.filter(p=>p.cliente_id===c.id):procs;
    $('#eProc').innerHTML=`<option value="">— nenhum${c&&!P.length?' (cliente sem processo)':''} —</option>`+P.map(p=>`<option value="${p.id}" ${p.id===sel?'selected':''}>${c?'':esc(nomeCli(p.cliente_id))+' · '}${esc(p.numero||'sem nº')}${p.acao?' · '+esc(p.acao):''}</option>`).join(''); };
  listaProc(e.processo_id);
  $('#eCli').addEventListener('input',()=>{ const c=cliDe(); if(c||!$('#eCli').value.trim()){ const pid=$('#eProc').value, p=byId(S.processos,pid); listaProc(p&&(!c||p.cliente_id===c.id)?pid:''); numProc(); } });
  $('#eProc').addEventListener('change',()=>{ const p=byId(S.processos,$('#eProc').value); if(p&&!cliDe()){ $('#eCli').value=nomeCliPuro(p.cliente_id); listaProc(p.id); } });
  const numProc=()=>{ const p=byId(S.processos,$('#eProc').value); const n=p?.numero||''; $('#eNumW').classList.toggle('hidden',!n); $('#eNumT').textContent=n; $('#eNumC').textContent='📋 copiar'; };
  $('#eProc').addEventListener('change',numProc); numProc();
  $('#eNum').onclick=async()=>{ const n=$('#eNumT').textContent; try{ await navigator.clipboard.writeText(n); }catch(_){ const t=document.createElement('textarea'); t.value=n; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } $('#eNumC').textContent='✓ copiado'; toast('Número copiado: '+n); };
  if(!id) $('#eCalc').onclick=()=>{ const n=Number($('#eDU').value); if(!(n>0)) return; const r=somarDiasUteis($('#eBase').value,n); $('#eData').value=r; $('#eCalcR').textContent='→ '+fdata(r); };
  const concluirJa=async()=>{ const d=$('#eConcData')?.value; if(!e.concluido && d && (!dataValida(d)||d>hoje())){ toast('Informe uma data de conclusão válida, até hoje.'); return; }
    modalSujo=false; fecharModal(); await concluirEvento(id,!e.concluido,d); };
  // concluir pede confirmação (fica ao lado do Salvar e é fácil clicar por engano); reabrir não precisa
  if($('#eConc')) $('#eConc').onclick=()=>{ if(e.concluido) return concluirJa(); $('#eConfirma').classList.remove('hidden'); $('#eConfSim').focus(); };
  if($('#eConfSim')){ $('#eConfSim').onclick=concluirJa; $('#eConfNao').onclick=()=>$('#eConfirma').classList.add('hidden'); }
  $('#eOk').onclick = async () => {
    const pid=$('#eProc').value||null, pr=byId(S.processos,pid), cli=cliDe();
    if($('#eCli').value.trim() && !cli){ $('#eErr').textContent='Cliente não encontrado: escolha um nome da lista ou deixe em branco.'; return; }
    const row={lembretes:[...document.querySelectorAll('.eLemb:checked')].map(i=>Number(i.value)),tipo:$('#eTipo').value,titulo:$('#eTit').value.trim(),data:$('#eData').value,hora:$('#eHora').value||null,local:$('#eLoc').value.trim()||null,descricao:$('#eDesc').value.trim()||null,processo_id:pid,cliente_id:pr?.cliente_id||cli?.id||null};
    if(!row.titulo){ $('#eErr').textContent='Informe o título.'; return; }
    if(!dataValida(row.data)){ $('#eErr').textContent='Data inválida.'; return; }
    if(id){ await q(sb.from('eventos').update(row).eq('id',id)); Object.assign(e,row); }
    else { const d=await q(sb.from('eventos').insert(row).select()); S.eventos.push(d[0]); registrarAto('evento_criado',{ref_id:d[0].id, processo_id:row.processo_id, cliente_id:row.cliente_id||byId(S.processos,row.processo_id)?.cliente_id, descricao:row.titulo}); }
    fecharModal(); toast('Salvo na agenda.'); render();
  };
  if(id&&$('#eDel')) $('#eDel').onclick=()=>confirmar('Excluir este compromisso?',async()=>{ await q(sb.from('eventos').delete().eq('id',id)); S.eventos=S.eventos.filter(x=>x.id!==id); render(); });
};
