/* =====================================================================
   ASSINATURA ELETRÔNICA PRÓPRIA
   O escritório envia um PDF; o cliente recebe um link exclusivo, confere,
   confirma CPF (e nascimento), desenha a assinatura e o sistema gera o PDF
   assinado com carimbo em todas as páginas e página de registro (trilha).
   ===================================================================== */
const ASS_FN = SUPABASE_URL + '/functions/v1/assinatura';
const ASS_ST = {pendente:['Aguardando','wait'], assinado:['Assinado','ok'], cancelado:['Cancelado','neu'], expirado:['Expirado','late']};
const assStatus = a => a.status==='pendente' && new Date(a.expira_em) < new Date() ? 'expirado' : a.status;
// vários documentos no mesmo link: o link é o do primeiro documento do lote
const assPrincipal = a => (a.lote && byId(S.assinaturas||[],a.lote)) || a;
const assDoLote = a => a.lote ? (S.assinaturas||[]).filter(x=>x.lote===a.lote).sort((x,y)=>(x.ordem||0)-(y.ordem||0)) : [a];
const assLink = a => location.origin + location.pathname.replace(/[^/]*$/, '') + 'assinar.html?t=' + assPrincipal(a).token;
const ASSF = {status:'', busca:'', fech:new Set()};
let PDFLIB = null;
async function pdfLib(){ if(PDFLIB) return PDFLIB; await new Promise((ok,err)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'; s.onload=ok; s.onerror=()=>err(new Error('Não foi possível carregar o pdf-lib.')); document.head.appendChild(s); }); PDFLIB=window.PDFLib; return PDFLIB; }
async function juntarPdfs(blobs){
  if(blobs.length===1) return blobs[0];
  const {PDFDocument}=await pdfLib(); const out=await PDFDocument.create();
  for(const b of blobs){ const d=await PDFDocument.load(await b.arrayBuffer()); (await out.copyPages(d,d.getPageIndices())).forEach(p=>out.addPage(p)); }
  return new Blob([await out.save()],{type:'application/pdf'});
}
async function sha256Hex(buf){ const h=await crypto.subtle.digest('SHA-256',buf); return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
function tokenAleatorio(n=32){ const a=new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b=>b.toString(16).padStart(2,'0')).join(''); }
function codigoCurto(){ const al='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const a=new Uint8Array(10); crypto.getRandomValues(a); const s=[...a].map(b=>al[b%al.length]).join(''); return s.slice(0,5)+s.slice(5); }
const soDig = s => String(s||'').replace(/\D/g,'');

window.carregarAssinaturas = async () => {
  if(!pode('documentos','gerar')) { S.assinaturas=[]; return; }
  let r=await sb.from('assinaturas').select('id,created_at,cliente_id,processo_id,titulo,token,codigo,status,expira_em,signatario_nome,signatario_contato,assinado_em,arquivo_original,arquivo_assinado,hash_assinado,eventos,evidencias,exige_selfie,exige_doc,exige_codigo,signatario_email,lote,ordem').order('created_at',{ascending:false});
  if(r.error) r=await sb.from('assinaturas').select('id,created_at,cliente_id,processo_id,titulo,token,codigo,status,expira_em,signatario_nome,signatario_contato,assinado_em,arquivo_original,arquivo_assinado,hash_assinado,eventos,evidencias,exige_selfie,exige_doc,exige_codigo,signatario_email').order('created_at',{ascending:false});   // migração 49 ainda não rodada
  S.assinaturas = r.error ? [] : r.data;
};

// lista organizada por cliente; documentos enviados no mesmo link ficam juntos
const assLinha = (a, noLote) => { const st=assStatus(a), [t,c]=ASS_ST[st]; const nAb=(a.eventos||[]).filter(e=>e.e==='visualizou').length;
  return `<tr><td${noLote?' style="padding-left:26px"':''}>${fdata(a.created_at.slice(0,10))}</td><td><b>${esc(a.titulo)}</b>${a.exige_selfie?' <span title="Exige selfie">🤳</span>':''}${a.exige_doc?' <span title="Exige foto do documento">🆔</span>':''}${a.exige_codigo?' <span title="Código por e-mail">📧</span>':''}${!a.exige_selfie&&!a.exige_doc?' <span class="pill late" style="font-size:11px;padding:1px 7px" title="Sem selfie e sem foto do documento: só o desenho da assinatura">⚠ sem verificação</span>':''}</td>
    <td>${esc(a.signatario_nome)}${a.signatario_contato?`<br><span class="muted" style="font-size:12.5px">${esc(a.signatario_contato)}</span>`:''}</td>
    <td><span class="pill ${c}">${t}</span>${a.assinado_em?`<br><span class="muted" style="font-size:12px">${new Date(a.assinado_em).toLocaleString('pt-BR')}</span>`:st==='pendente'?`<br><span class="muted" style="font-size:12px">${nAb?`abriu ${nAb} ${nAb>1?'vezes':'vez'}`:'ainda não abriu'}</span>`:''}</td>
    <td style="font-family:monospace">${esc(a.codigo)}</td>
    <td class="num" style="white-space:nowrap">${st==='assinado'?`<button class="btn sm pri" onclick="assBaixar('${a.id}',true)">PDF assinado</button>`:''}
      ${st==='pendente'&&!noLote?`<button class="btn sm" onclick="assEnviar('${a.id}')">Enviar link</button>`:''}
      <button class="btn sm" onclick="assDetalhes('${a.id}')">Detalhes</button></td></tr>`; };
function assGrupos(L){
  const porCli=new Map();
  L.forEach(a=>{ const k=a.cliente_id||''; if(!porCli.has(k)) porCli.set(k,[]); porCli.get(k).push(a); });
  const recente=arr=>arr.reduce((m,a)=>a.created_at>m?a.created_at:m,'');
  return [...porCli.entries()].sort((x,y)=>recente(y[1]).localeCompare(recente(x[1]))).map(([cid,arr])=>{
    const cli=byId(S.clientes,cid), nome=cli?nomeCliExib(cli):'Sem cliente', fech=ASSF.fech.has(cid);
    const pend=arr.filter(a=>assStatus(a)==='pendente').length, assn=arr.filter(a=>a.status==='assinado').length;
    let h=`<tr class="as-cli" onclick="assTogCli('${cid}')" style="cursor:pointer;background:var(--bg2,#f3f5f8)"><td colspan="6"><b>${fech?'▸':'▾'} ${esc(nome)}</b> <span class="muted" style="font-size:12.5px">· ${arr.length} documento${arr.length>1?'s':''}${assn?` · ${assn} assinado${assn>1?'s':''}`:''}${pend?` · <span style="color:#b26a00">${pend} aguardando</span>`:''}</span></td></tr>`;
    if(fech) return h;
    const envios=new Map(); arr.forEach(a=>{ const k=a.lote||a.id; if(!envios.has(k)) envios.set(k,[]); envios.get(k).push(a); });
    [...envios.values()].sort((x,y)=>recente(y).localeCompare(recente(x))).forEach(g=>{
      g.sort((x,y)=>(x.ordem||0)-(y.ordem||0));
      if(g.length===1){ h+=assLinha(g[0],false); return; }
      const pg=g.find(a=>assStatus(a)==='pendente');
      h+=`<tr><td colspan="6" style="padding:8px 10px 2px;border-bottom:0"><span class="muted" style="font-size:12.5px">📎 Enviados juntos no mesmo link em ${fdata(g[0].created_at.slice(0,10))} · ${g.length} documentos</span>${pg?` <button class="btn sm" style="margin-left:8px" onclick="assEnviar('${pg.id}')">Enviar link</button>`:''}</td></tr>`;
      h+=g.map(a=>assLinha(a,true)).join('');
    });
    return h; }).join('');
}
window.assTogCli = cid => { ASSF.fech.has(cid)?ASSF.fech.delete(cid):ASSF.fech.add(cid); VIEWS.p_assinaturas(); };

VIEWS.p_assinaturas = () => {
  const L0=(S.assinaturas||[]);
  const cont={}; L0.forEach(a=>{ const k=assStatus(a); cont[k]=(cont[k]||0)+1; });
  let L=L0.filter(a=>!ASSF.status||assStatus(a)===ASSF.status);
  if(ASSF.busca){ const b=ASSF.busca.toLowerCase(); L=L.filter(a=>(a.titulo+' '+a.signatario_nome+' '+nomeCliExib(byId(S.clientes,a.cliente_id))+' '+a.codigo).toLowerCase().includes(b)); }
  $('#view').innerHTML=`<div class="filters no-print"><input id="asB" placeholder="Buscar documento, cliente, signatário ou código..." value="${esc(ASSF.busca)}" style="min-width:280px">
    <div class="seg">${[['','Todas'],['pendente','Aguardando'],['assinado','Assinadas'],['expirado','Expiradas'],['cancelado','Canceladas']].map(([k,t])=>`<button class="${ASSF.status===k?'on':''}" onclick="ASSF.status='${k}';VIEWS.p_assinaturas()">${t}${k&&cont[k]?` (${cont[k]})`:''}</button>`).join('')}</div>
    <span class="grow"></span><button class="btn pri" onclick="novaAssinatura()">+ Enviar documento para assinatura</button></div>
  <div class="card" style="padding:0"><div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>Enviado em</th><th>Documento</th><th>Signatário</th><th>Situação</th><th>Código</th><th></th></tr></thead><tbody>
  ${assGrupos(L) || '<tr><td colspan="6" class="empty">Nenhuma solicitação de assinatura.</td></tr>'}
  </tbody></table></div></div>`;
  let t; $('#asB').oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ ASSF.busca=$('#asB').value; VIEWS.p_assinaturas(); const n=$('#asB'); n.focus(); n.setSelectionRange(n.value.length,n.value.length); },300); };
};

window.assBaixar = async (id, assinado) => {
  const a=byId(S.assinaturas,id); const path=assinado?a.arquivo_assinado:a.arquivo_original;
  const {data,error}=await sb.storage.from('assinaturas').createSignedUrl(path,120,{download:`${a.titulo}${assinado?' - assinado':''}.pdf`.replace(/[\\/:*?"<>|]/g,'-')});
  if(error){ toast('Não foi possível baixar: '+error.message); return; }
  location.href=data.signedUrl;
};

window.assEnviar = id => {
  const a=byId(S.assinaturas,id), link=assLink(a), cli=byId(S.clientes,a.cliente_id);
  const tel=soDig(a.signatario_contato||cli?.telefone||''); const fone=tel? (tel.length<=11?'55'+tel:tel) : '';
  const primeiro=(a.signatario_nome||'').split(' ')[0];
  const lote=assDoLote(a).filter(x=>assStatus(x)==='pendente'); const varios=lote.length>1;
  const oque=varios?`os documentos abaixo:\n${lote.map(x=>'• '+x.titulo).join('\n')}`:`o documento "${a.titulo}":`;
  const msg=`Olá, ${primeiro}! Aqui é do escritório Barbosa e Biondi Advogados. Segue o link para você conferir e assinar eletronicamente ${oque}\n\n${link}\n\nO link é pessoal e vale até ${new Date(a.expira_em).toLocaleDateString('pt-BR')}. Qualquer dúvida, estamos à disposição.`;
  abrirModal(`<h3>Enviar link de assinatura</h3><p><b>${varios?lote.map(x=>esc(x.titulo)).join(' · '):esc(a.titulo)}</b> · ${esc(a.signatario_nome)}</p>${varios?`<p class="muted" style="font-size:12.5px">Um link só para os ${lote.length} documentos: o cliente assina uma vez e cada documento fica separado, com seu próprio registro de assinatura.</p>`:''}
    ${(()=>{ const ex=[a.exige_selfie?'🤳 selfie':'',a.exige_doc?'🆔 foto do documento':'',a.exige_codigo?'📧 código por e-mail':''].filter(Boolean);
      return ex.length ? `<div style="background:#e5f4e8;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:13px">O cliente <b>só consegue assinar</b> com: ${ex.join(' · ')}</div>`
        : `<div style="background:#fde8e8;color:#b42318;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:13px"><b>⚠ Sem verificação de identidade:</b> o cliente assina só com o desenho da assinatura.</div>`; })()}
    <label class="f"><span>Link exclusivo do signatário</span><input id="asLink" value="${esc(link)}" readonly onclick="this.select()"></label>
    <label class="f"><span>Mensagem</span><textarea id="asMsg" rows="6">${esc(msg)}</textarea></label>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px">O link é pessoal: envie só para o próprio signatário (WhatsApp ou e-mail cadastrados).</div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn" id="asCop">Copiar mensagem</button>${fone?`<button class="btn pri" id="asWa">Abrir no WhatsApp</button>`:''}</div>`, {medio:true});
  $('#asCop').onclick=async()=>{ try{ await navigator.clipboard.writeText($('#asMsg').value); toast('Mensagem copiada.'); }catch(e){ $('#asMsg').select(); document.execCommand('copy'); toast('Mensagem copiada.'); } };
  if(fone) $('#asWa').onclick=()=>window.open('https://wa.me/'+fone+'?text='+encodeURIComponent($('#asMsg').value),'_blank');
};

window.assDetalhes = id => {
  const a=byId(S.assinaturas,id), st=assStatus(a), cli=byId(S.clientes,a.cliente_id);
  const nomeEv={criado:'Enviado para assinatura',visualizou:'Signatário abriu o documento',tentativa_recusada:'Tentativa recusada',assinou:'Assinado',cancelado:'Cancelado',onedrive:'Copiado para o OneDrive',codigo_enviado:'Código enviado por e-mail'};
  abrirModal(`<h3>${esc(a.titulo)}</h3>
    <p><span class="pill ${ASS_ST[st][1]}">${ASS_ST[st][0]}</span> · código <b style="font-family:monospace">${esc(a.codigo)}</b>${cli?` · ${esc(nomeCliExib(cli))}`:''}</p>
    <p class="muted" style="font-size:13px">Signatário: ${esc(a.signatario_nome)}${a.signatario_contato?' · '+esc(a.signatario_contato):''} · válido até ${new Date(a.expira_em).toLocaleDateString('pt-BR')}</p>
    ${a.exige_selfie||a.exige_doc||a.exige_codigo?`<p class="muted" style="font-size:12.5px">Exigido: ${[a.exige_selfie?'selfie':'',a.exige_doc?'foto do documento':'',a.exige_codigo?(a.signatario_email?'código enviado a '+esc(a.signatario_email):'código por e-mail (o cliente informa o e-mail)'):''].filter(Boolean).join(' e ')}</p>`:''}
    ${a.lote&&assDoLote(a).length>1?`<p class="muted" style="font-size:12.5px">Enviado no mesmo link com: ${assDoLote(a).filter(x=>x.id!==a.id).map(x=>esc(x.titulo)).join(', ')}</p>`:''}
    ${a.hash_assinado?`<p class="muted" style="font-size:12px;word-break:break-all">SHA-256 do assinado: ${esc(a.hash_assinado)}</p>`:''}
    ${Object.keys(a.evidencias?.fotos||{}).length?`<div id="asFotos" style="display:flex;gap:10px;flex-wrap:wrap;margin:8px 0">Carregando fotos...</div>`:''}
    <h4 style="margin:12px 0 6px">Histórico · link aberto ${(a.eventos||[]).filter(e=>e.e==='visualizou').length} vez(es)</h4>
    <div style="max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:8px">${(a.eventos||[]).map(e=>`<div class="list-item"><span class="grow">${esc(nomeEv[e.e]||e.e)}${e.motivo?' · '+esc(e.motivo):''}<br><span class="muted" style="font-size:12px">${new Date(e.t).toLocaleString('pt-BR')}${e.ip?' · IP '+esc(e.ip):''}</span></span></div>`).join('')||'<div class="empty">Sem eventos.</div>'}</div>
    <div class="modal-actions">${ehDono()?`<button class="btn danger" id="asDel" style="margin-right:auto">Excluir</button>`:''}${st==='pendente'?`<button class="btn danger" id="asCan">Cancelar solicitação</button>`:''}
      <button class="btn" onclick="assBaixar('${a.id}',false)">Original</button>${st==='assinado'?`<button class="btn pri" onclick="assBaixar('${a.id}',true)">PDF assinado</button>`:''}
      <button class="btn" onclick="fecharModal()">Fechar</button></div>`, {medio:true});
  if($('#asFotos')){ (async()=>{ const nomes={selfie:'Selfie',documento_frente:'Documento (frente)',documento_verso:'Documento (verso)'}; let h='';
    for(const [k,path] of Object.entries(a.evidencias.fotos)){ const {data}=await sb.storage.from('assinaturas').createSignedUrl(path,600); if(data) h+=`<a href="${data.signedUrl}" target="_blank" rel="noopener" style="text-align:center;font-size:12px;color:inherit;text-decoration:none"><img src="${data.signedUrl}" style="width:120px;height:120px;object-fit:cover;border-radius:8px;border:1px solid var(--line);display:block;margin-bottom:3px">${nomes[k]||k}</a>`; }
    const el=$('#asFotos'); if(el) el.innerHTML=h||'<span class="muted">Fotos indisponíveis.</span>'; })(); }
  if($('#asCan')) $('#asCan').onclick=()=>confirmar('Cancelar esta solicitação? O link deixa de funcionar.', async()=>{
    const ev=(a.eventos||[]).concat([{t:new Date().toISOString(),e:'cancelado'}]);
    // só cancela se ainda estiver pendente: se o cliente assinou enquanto a tela estava aberta, nada é sobrescrito
    const {data:atual}=await sb.from('assinaturas').select('*').eq('id',a.id).maybeSingle();
    if(atual && atual.status!=='pendente'){ Object.assign(a,atual); fecharModal(); toast('Esta solicitação não está mais pendente (já foi assinada ou alterada). Nada foi cancelado.'); render(); return; }
    const ev2=((atual||a).eventos||[]).concat([{t:new Date().toISOString(),e:'cancelado'}]);
    const r=await q(sb.from('assinaturas').update({status:'cancelado',eventos:ev2}).eq('id',a.id).eq('status','pendente').select());
    if(!r.length){ fecharModal(); toast('Esta solicitação não está mais pendente. Nada foi cancelado.'); return; }
    Object.assign(a,r[0]); fecharModal(); toast('Solicitação cancelada.'); render(); }, 'Cancelar solicitação');
  if($('#asDel')) $('#asDel').onclick=()=>confirmar('Excluir a solicitação e os arquivos (original e assinado)? Isso não pode ser desfeito.', async()=>{
    const usadas=new Set((S.assinaturas||[]).filter(x=>x.id!==a.id).flatMap(x=>Object.values(x.evidencias?.fotos||{})));   // fotos do mesmo link continuam com os outros documentos
    const arqs=[a.arquivo_original,a.arquivo_assinado,...Object.values(a.evidencias?.fotos||{}).filter(f=>!usadas.has(f))].filter(Boolean); if(arqs.length) await sb.storage.from('assinaturas').remove(arqs);
    await q(sb.from('assinaturas').delete().eq('id',a.id)); S.assinaturas=S.assinaturas.filter(x=>x.id!==a.id); fecharModal(); toast('Excluída.'); render(); });
};

/* nova solicitação: PDF(s) enviados do computador ou vindos de "Gerar documentos".
   Vários documentos = um link só; cada documento continua separado (PDF, código e registro próprios). */
window.novaAssinatura = (pre={}) => {
  let DOCS = pre.docs ? pre.docs.slice() : pre.blob ? [{titulo:pre.titulo||'', blob:pre.blob}] : [];
  const doSistema = DOCS.length>0;
  const cliOpts=S.clientes.filter(c=>c.ativo!==false).slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(c=>`<option value="${c.id}" ${c.id===pre.cliente_id?'selected':''}>${esc(nomeCliExib(c))}</option>`).join('');
  abrirModal(`<h3>Enviar documento para assinatura</h3>
  <div class="fgrid">
    <label class="f s2"><span>Cliente</span><select id="naCli"><option value="">Escolha...</option>${cliOpts}</select></label>
    <label class="f s2"><span>Processo (opcional)</span><select id="naProc"></select></label>
    ${doSistema?'':`<label class="f s2"><span>PDF(s) a assinar (pode escolher vários: cada um vira um documento separado, todos no mesmo link)</span><input id="naArq" type="file" accept="application/pdf" multiple></label>`}
    <div class="s2" id="naTits"></div>
    <label class="f"><span>Quem assina</span><input id="naNome"></label>
    <label class="f"><span>CPF de quem assina</span><input id="naCpf" placeholder="confere na hora de assinar"></label>
    <label class="f"><span>WhatsApp / e-mail</span><input id="naCont"></label>
    <label class="f"><span>Data de nascimento (2º fator, opcional)</span><input id="naNasc" type="date"></label>
    <label class="f"><span>Validade do link (dias)</span><input id="naDias" type="number" min="1" max="90" value="15"></label>
    <div class="s2" style="margin:2px 0 8px"><div class="muted" style="font-size:12.5px;margin-bottom:6px">Exigir do signatário, além da assinatura:</div>
      <label class="chk" style="margin-bottom:6px"><input type="checkbox" id="naSelfie" checked> Selfie (foto do rosto no momento da assinatura)</label>
      <label class="chk" style="margin-bottom:6px"><input type="checkbox" id="naDoc" checked> Foto do documento de identidade (RG ou CNH)</label>
      <label class="chk" style="margin-bottom:0"><input type="checkbox" id="naCod" checked> Código de confirmação enviado ao e-mail do signatário</label>
      <label class="f" id="wNaEmail" style="margin:8px 0 0;max-width:420px"><span>E-mail que recebe o código (opcional)</span><input id="naEmail" type="email" placeholder="Em branco: o cliente digita o e-mail dele ao assinar"></label></div>
  </div>
  <div class="muted" style="font-size:12.5px">O que for marcado acima é obrigatório: o cliente não consegue assinar sem cumprir. A assinatura entra acima do nome do cliente nos blocos de assinatura e cada PDF assinado ganha carimbo em todas as páginas e uma página de registro com IP, data e hora, dispositivo, fotos de identificação e código de verificação.</div>
  <div class="err" id="naErr"></div>
  <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="naOk">Criar link de assinatura</button></div>`, {medio:true});
  const pintaTits=()=>{ const el=$('#naTits');
    if(!DOCS.length){ el.innerHTML=`<label class="f"><span>Título do documento</span><input id="naTit0" placeholder="Ex.: Procuração"></label>`; return; }
    el.innerHTML=DOCS.map((d,i)=>`<label class="f" style="margin-bottom:6px"><span>${DOCS.length>1?`Documento ${i+1} de ${DOCS.length}`:'Título do documento'} <span class="muted">(${Math.max(1,Math.round(d.blob.size/1024))} KB)</span></span><input id="naTit${i}" value="${esc(d.titulo||'')}"></label>`).join('')
      + (DOCS.length>1?`<div class="muted" style="font-size:12.5px;margin:-2px 0 10px">O cliente recebe um link só e assina uma vez; cada documento sai em PDF separado, com seu próprio registro de assinatura.</div>`:''); };
  pintaTits();
  if($('#naArq')) $('#naArq').onchange=()=>{ const ant=DOCS.map((d,i)=>$('#naTit'+i)?.value);
    DOCS=[...$('#naArq').files].map((f,i)=>({titulo:ant[i]&&DOCS[i]?.arquivo===f.name?ant[i]:f.name.replace(/\.pdf$/i,''), blob:f, arquivo:f.name})); pintaTits(); };
  const preencher=()=>{ const c=byId(S.clientes,$('#naCli').value); const rep=c&&typeof precisaRep==='function'&&precisaRep(c)?byId(S.clientes,c.representante_id):null; const s=rep||c;
    $('#naNome').value=s?.nome||''; $('#naCpf').value=s?.documento||''; $('#naCont').value=s?.telefone||s?.email||''; $('#naNasc').value=''; $('#naEmail').value=s?.email||c?.email||'';
    $('#naProc').innerHTML='<option value="">—</option>'+S.processos.filter(p=>c&&p.cliente_id===c.id).map(p=>`<option value="${p.id}" ${p.id===pre.processo_id?'selected':''}>${esc(p.numero||p.acao||'')}</option>`).join(''); };
  $('#naCli').onchange=preencher; preencher();
  const visEmail=()=>$('#wNaEmail').style.display=$('#naCod').checked?'':'none'; $('#naCod').onchange=visEmail; visEmail();
  ['#naSelfie','#naDoc','#naCod'].forEach(k=>$(k).addEventListener('change',()=>{ delete $('#naOk').dataset.semOk; $('#naOk').textContent='Criar link de assinatura'; $('#naErr').textContent=''; }));
  $('#naOk').onclick=async()=>{
    const err=m=>{ $('#naErr').textContent=m; };
    const cli=byId(S.clientes,$('#naCli').value), nome=$('#naNome').value.trim();
    if(!cli) return err('Escolha o cliente.');
    if(!DOCS.length) return err('Escolha o PDF.');
    const tits=DOCS.map((d,i)=>($('#naTit'+i)?.value||'').trim());
    if(tits.some(t=>!t)) return err(DOCS.length>1?'Dê um título a cada documento.':'Dê um título ao documento.');
    if(nome.split(/\s+/).length<2) return err('Informe o nome completo de quem assina.');
    const cpf=soDig($('#naCpf').value); if(cpf && cpf.length!==11 && cpf.length!==14) return err('CPF inválido.');
    const exCod=$('#naCod').checked, email=$('#naEmail').value.trim().toLowerCase();
    if(exCod && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('E-mail inválido. Corrija ou deixe em branco para o cliente informar o dele ao assinar.');
    const exS=$('#naSelfie').checked, exD=$('#naDoc').checked;
    const sem=[!exS?'selfie':'',!exD?'foto do documento':'',!exCod?'código por e-mail':''].filter(Boolean);
    const assin=sem.join('|');
    if(sem.length && $('#naOk').dataset.semOk!==assin){ $('#naOk').dataset.semOk=assin; setTimeout(()=>{ const x=$('#naOk'); if(x&&x.dataset.semOk===assin) x.textContent='Criar mesmo assim'; },60);   // depois da trava de clique duplo, que restaura o texto
      return err(`⚠ Atenção: o cliente vai poder assinar SEM ${sem.join(', ')}. Se foi sem querer, marque a caixinha. Para criar assim mesmo, clique em "Criar mesmo assim".`); }
    const b=$('#naOk'); b.disabled=true; b.textContent='Enviando...';
    const dias=Math.min(90,Math.max(1,Number($('#naDias').value)||15)), expira=new Date(Date.now()+dias*864e5).toISOString();
    const rows=[], paths=[];
    const desfaz=async m=>{ if(rows.length) await sb.from('assinaturas').delete().in('id',rows.map(r=>r.id)); if(paths.length) await sb.storage.from('assinaturas').remove(paths); b.disabled=false; b.textContent='Criar link de assinatura'; return err(m); };
    try{
      for(let i=0;i<DOCS.length;i++){
        const buf=await DOCS[i].blob.arrayBuffer(); if(!/^%PDF/.test(new TextDecoder().decode(buf.slice(0,5)))) return desfaz(`"${tits[i]}" não é um PDF.`);
        const id=uuid(), path=`${S.donoId}/${id}/original.pdf`, hash=await sha256Hex(buf);
        const up=await sb.storage.from('assinaturas').upload(path,DOCS[i].blob,{contentType:'application/pdf'}); if(up.error) return desfaz('Falha ao enviar o PDF: '+up.error.message);
        paths.push(path);
        const row={id,cliente_id:cli.id,processo_id:$('#naProc').value||null,titulo:tits[i],token:tokenAleatorio(),codigo:codigoCurto(),arquivo_original:path,hash_original:hash,ancora:cli.nome,
          signatario_nome:nome,signatario_cpf:cpf||null,signatario_nasc:$('#naNasc').value||null,signatario_contato:$('#naCont').value.trim()||null,expira_em:expira,
          exige_selfie:exS, exige_doc:exD, exige_codigo:exCod, signatario_email:exCod&&email?email:null,
          eventos:[{t:new Date().toISOString(),e:'criado',por:S.user.email}]};
        if(DOCS.length>1){ row.lote=rows[0]?.id||id; row.ordem=i; }
        const ins=await sb.from('assinaturas').insert(row).select('*');
        if(ins.error) return desfaz(/lote|ordem/.test(ins.error.message)?'Para enviar vários documentos no mesmo link, rode antes a migração 49 no Supabase.':'Falha ao criar: '+ins.error.message);
        const g=ins.data[0]; rows.push(g);
        if(!!g.exige_selfie!==exS || !!g.exige_doc!==exD || !!g.exige_codigo!==exCod) return desfaz('O banco não gravou as exigências de verificação. Nada foi criado. Rode a migração 49 no Supabase e tente de novo.');
      }
    }catch(e){ return desfaz('Não consegui ler o PDF: '+(e.message||e)); }
    S.assinaturas=rows.slice().reverse().concat(S.assinaturas||[]);
    registrarAtos(rows.map(g=>({tipo:'assinatura', ref_id:g.id, processo_id:g.processo_id, cliente_id:g.cliente_id, descricao:g.titulo+' · '+(g.signatario_nome||'')})));
    if(S.view==='p_assinaturas') render();
    assEnviar(rows[0].id);
  };
};
