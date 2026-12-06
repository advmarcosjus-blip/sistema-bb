/* =====================================================================
   ONEDRIVE (só o administrador)
   - Aba "Arquivos" no processo: mostra a pasta do processo no OneDrive
     (padrão: <pasta dos clientes>/<letra>/<cliente>/<número do processo>).
   - Documentos assinados: copiados sozinhos para <pasta dos assinados>/<tipo>/.
   O espaço usado é o do OneDrive do administrador. Pastas em escritorio.config.onedrive.
   ===================================================================== */
// a cópia automática começa desligada: liga-se em Configurações depois de conferir as pastas
const OD_PADRAO = {raiz:'01 - PASTA RAIZ/00 - BARBOSA E BIONDI ADVOGADOS', clientes:'Clientes', assinados:'Documentos assinados', auto:false};
const odCfg = () => Object.assign({}, OD_PADRAO, (typeof CFG!=='undefined' && CFG.onedrive) || {});
// as pastas dos clientes e dos assinados ficam dentro da pasta do escritório
const odDirCli = () => odCaminho(odCfg().raiz).concat(odCaminho(odCfg().clientes));
const odDirAss = () => odCaminho(odCfg().raiz).concat(odCaminho(odCfg().assinados));
const GRAPH = 'https://graph.microsoft.com/v1.0';
const odSemAcento = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
// nomes válidos no OneDrive (sem \ / : * ? " < > | e sem ponto ou espaço no fim)
const odNome = s => String(s||'').replace(/[\\/:*?"<>|#%]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,150) || 'sem nome';
const odCaminho = p => String(p||'').split('/').map(s=>s.trim()).filter(Boolean);
const odEnc = segs => segs.map(encodeURIComponent).join('/');

async function odTokenSilencioso(){
  try{ const app=msalInst(); const conta=app.getAllAccounts()[0]; if(!conta) return null;
    return (await app.acquireTokenSilent({scopes:MS_SCOPES, account:conta})).accessToken; }catch(e){ return null; }
}
const odConta = () => { try{ return msalInst().getAllAccounts()[0]||null; }catch(e){ return null; } };
async function odApi(token, url, opts={}){
  const r = await fetch(url.startsWith('http')?url:GRAPH+url, {...opts, headers:{Authorization:'Bearer '+token, ...(opts.json?{'Content-Type':'application/json'}:{}), ...(opts.headers||{})}, body:opts.json?JSON.stringify(opts.json):opts.body});
  if(r.status===204) return null;
  const txt = await r.text(); let d=null; try{ d=txt?JSON.parse(txt):null; }catch(e){}
  if(!r.ok){ const e=new Error((d&&d.error&&d.error.message)||('erro '+r.status)); e.status=r.status; throw e; }
  return d;
}
const odItemPorCaminho = (token, segs) => odApi(token, segs.length ? `/me/drive/root:/${odEnc(segs)}` : '/me/drive/root');
const odPastasCache = {};
// garante que a pasta exista (cria o que faltar) e devolve o item
async function odGarantirPasta(token, segs){
  const chave = segs.join('/').toLowerCase(); if(odPastasCache[chave]) return odPastasCache[chave];
  let atual = await odApi(token, '/me/drive/root');
  for(let i=0;i<segs.length;i++){
    try{ atual = await odApi(token, `/me/drive/items/${atual.id}:/${encodeURIComponent(segs[i])}`); }
    catch(e){ if(e.status!==404) throw e;
      try{ atual = await odApi(token, `/me/drive/items/${atual.id}/children`, {method:'POST', json:{name:segs[i], folder:{}, '@microsoft.graph.conflictBehavior':'fail'}}); }
      catch(e2){ if(e2.status!==409) throw e2; atual = await odApi(token, `/me/drive/items/${atual.id}:/${encodeURIComponent(segs[i])}`); } }
  }
  return odPastasCache[chave] = atual;
}
// envia um arquivo para a pasta (se já existir um com o mesmo nome, o OneDrive acrescenta um número)
async function odEnviar(token, pastaId, nome, blob){
  if(blob.size <= 4*1024*1024)
    return odApi(token, `/me/drive/items/${pastaId}:/${encodeURIComponent(nome)}:/content?@microsoft.graph.conflictBehavior=rename`, {method:'PUT', body:blob, headers:{'Content-Type':blob.type||'application/octet-stream'}});
  const s = await odApi(token, `/me/drive/items/${pastaId}:/${encodeURIComponent(nome)}:/createUploadSession`, {method:'POST', json:{item:{'@microsoft.graph.conflictBehavior':'rename'}}});
  const PEDACO = 320*1024*10; let ini=0, fim, r;
  while(ini < blob.size){ fim=Math.min(ini+PEDACO, blob.size);
    r = await fetch(s.uploadUrl, {method:'PUT', headers:{'Content-Range':`bytes ${ini}-${fim-1}/${blob.size}`}, body:blob.slice(ini,fim)});
    if(!r.ok && r.status!==202) throw new Error('envio '+r.status); ini=fim; }
  return r.json();
}
// abre no programa do computador (Word, Excel, PowerPoint), editando direto o arquivo do OneDrive
const OD_APPS = {doc:['ms-word','Word'],docx:['ms-word','Word'],rtf:['ms-word','Word'],xls:['ms-excel','Excel'],xlsx:['ms-excel','Excel'],ppt:['ms-powerpoint','PowerPoint'],pptx:['ms-powerpoint','PowerPoint']};
function odAppLink(it){ const ext=(it.name.split('.').pop()||'').toLowerCase(), ap=OD_APPS[ext], url=it.webDavUrl;
  return ap && url ? ` <a class="btn sm" style="margin-left:6px;padding:2px 8px" href="${esc(ap[0]+':ofe|u|'+url)}" title="Abrir no ${ap[1]} do computador">Abrir no ${ap[1]}</a>` : ''; }
const odTamanho = n => n==null?'':n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';

/* ---------- conectar ---------- */
window.odConectar = async (depois) => {
  try{ await tokenMicrosoft(); toast('OneDrive conectado.'); if(depois) depois(); else render(); odSincronizarAssinados(); }
  catch(e){ toast('Não foi possível conectar: '+(e.message||e)); }
};
window.odDesconectar = async () => {
  const conta=odConta(); if(!conta) return;
  try{ await msalInst().logoutPopup({account:conta, mainWindowRedirectUri:location.href}); }catch(e){ try{ Object.keys(localStorage).filter(k=>/msal|login\.windows|login\.microsoftonline/i.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(_){} }
  msalApp=null; render();
};

/* ---------- aba Arquivos do processo ---------- */
const OD_NAV = {};   // pasta aberta por processo (para entrar em subpastas como Minutas)
const odPastasProc = () => (typeof lerPref==='function' && lerPref('od_pastas')) || {};
function odCaminhoPadrao(p){
  const c=byId(S.clientes,p.cliente_id); const nome=odNome(c?.nome||'Sem cliente');
  const letra=(odSemAcento(nome).match(/[A-Za-z0-9]/)||['#'])[0].toUpperCase();
  return odDirCli().concat([letra, nome, odNome(p.numero||'Sem número')]);
}
window.odAbaProcesso = async p => {
  const box=$('#odArq'); if(!box) return;
  const token=await odTokenSilencioso();
  if(!token){ box.innerHTML=`<p style="margin:0 0 10px">Conecte o seu OneDrive para ver aqui os arquivos deste processo (minutas, documentos, processo integral).</p><button class="btn pri" onclick="odConectar()">Conectar ao OneDrive</button>
    <p class="muted" style="font-size:12.5px;margin:10px 0 0">A Microsoft pede login e autorização na primeira vez.</p>`; return; }
  const pilha=OD_NAV[p.id]||(OD_NAV[p.id]=[]);       // subpastas abertas dentro da pasta do processo
  const salvo=odPastasProc()[p.id], padrao=odCaminhoPadrao(p);
  let pasta=null;
  try{ pasta = pilha.length ? await odApi(token, `/me/drive/items/${pilha[pilha.length-1]}`) : salvo ? await odApi(token, `/me/drive/items/${salvo}`) : await odItemPorCaminho(token, padrao); }
  catch(e){ if(e.status!==404){ box.innerHTML=`<div class="err">Erro ao abrir o OneDrive: ${esc(e.message)}</div>`; return; } }
  if($('#odArq')!==box) return;
  if(!pasta && pilha.length){ pilha.length=0; return odAbaProcesso(p); }
  if(!pasta){
    box.innerHTML=`<p style="margin:0 0 6px">Não encontrei a pasta deste processo no OneDrive:</p><p style="margin:0 0 12px"><code>${esc(padrao.join(' / '))}</code></p>
      <div class="row"><button class="btn pri" id="odCriar">Criar esta pasta</button><button class="btn" id="odEsc">Escolher outra pasta</button></div>
      <p class="muted" style="font-size:12.5px;margin:10px 0 0">A pasta dos clientes pode ser mudada em Configurações.</p>`;
    $('#odCriar').onclick=async()=>{ $('#odCriar').disabled=true; try{ await odGarantirPasta(token,padrao); if(salvo) await odLembrarPasta(p.id,null); odAbaProcesso(p); }catch(e){ toast('Erro: '+e.message); $('#odCriar').disabled=false; } };
    $('#odEsc').onclick=()=>odEscolherPasta(token,p); return; }
  let itens=[]; try{ const r=await odApi(token, `/me/drive/items/${pasta.id}/children?$top=500`); itens=r.value||[]; }catch(e){ box.innerHTML=`<div class="err">${esc(e.message)}</div>`; return; }
  if($('#odArq')!==box) return;
  itens.sort((a,b)=>(!!b.folder - !!a.folder) || a.name.localeCompare(b.name,'pt-BR'));
  box.innerHTML=`<div class="row" style="margin-bottom:10px">
      ${pilha.length?`<button class="btn sm" id="odVolta">‹ Voltar</button>`:''}<span class="grow"><b>📁 ${esc(pasta.name)}</b></span>
      <a class="btn sm" href="${esc(pasta.webUrl)}" target="_blank" rel="noopener">Abrir no OneDrive</a>
      <label class="btn sm pri" style="cursor:pointer">Enviar arquivo<input type="file" id="odUp" multiple hidden></label>
      ${pilha.length?'':`<button class="btn sm" id="odTroca" title="Ligar este processo a outra pasta do OneDrive">Trocar pasta</button>`}</div>
    ${itens.length?`<table><thead><tr><th>Nome</th><th>Alterado em</th><th class="num">Tamanho</th></tr></thead><tbody>${itens.map(it=>`<tr>
      <td>${it.folder?`<a style="cursor:pointer;text-decoration:underline" data-pasta="${it.id}">📁 ${esc(it.name)}</a> <span class="muted" style="font-size:12px">${it.folder.childCount} item(ns)</span>`:`<a href="${esc(it.webUrl)}" target="_blank" rel="noopener" title="Abrir no navegador">📄 ${esc(it.name)}</a>${odAppLink(it)}`}</td>
      <td class="muted">${new Date(it.lastModifiedDateTime).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</td><td class="num muted">${it.folder?'':odTamanho(it.size)}</td></tr>`).join('')}</tbody></table>`
    :'<div class="empty">Pasta vazia.</div>'}
    <div class="muted" style="font-size:12.5px;margin-top:8px">Clique no nome para abrir no navegador, ou em "Abrir no Word" para editar no Word do computador (as alterações são salvas direto no OneDrive). O que o Claude salvar nesta pasta aparece aqui.</div>`;
  box.querySelectorAll('[data-pasta]').forEach(a=>a.onclick=()=>{ pilha.push(a.dataset.pasta); odAbaProcesso(p); });
  if($('#odVolta')) $('#odVolta').onclick=()=>{ pilha.pop(); odAbaProcesso(p); };
  if($('#odTroca')) $('#odTroca').onclick=()=>odEscolherPasta(token,p);
  $('#odUp').onchange=async e=>{ const fs=[...e.target.files]; if(!fs.length) return; toast('Enviando '+fs.length+' arquivo(s)...');
    try{ for(const f of fs) await odEnviar(token, pasta.id, f.name, f); toast('Arquivo(s) enviado(s).'); }catch(err){ toast('Falha no envio: '+err.message); } odAbaProcesso(p); };
};
async function odLembrarPasta(pid, itemId){ const m={...odPastasProc()}; if(itemId) m[pid]=itemId; else delete m[pid]; await salvarPref('od_pastas', m); }
// opts: {titulo, inicio:[[segs], ...], aoUsar(item)}; sem opts, liga a pasta ao processo p
async function odEscolherPasta(token, p, opts={}){
  let atual = null, pilha=[], cam=[];   // cam: caminho da pasta aberta, montado pela navegação
  for(const segs of (opts.inicio || [odDirCli(), odCaminho(odCfg().raiz), []])){ try{ atual = await odItemPorCaminho(token, segs); cam=segs.slice(); break; }catch(e){} }
  const desenhar = async () => {
    $('#odLista').innerHTML='<div class="muted">Carregando...</div>';
    const r=await odApi(token, `/me/drive/items/${atual.id}/children?$top=500`);
    const pastas=(r.value||[]).filter(x=>x.folder).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    const arqs=(r.value||[]).filter(x=>!x.folder).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    $('#odAqui').textContent=atual.name==='root'?'OneDrive':atual.name; $('#odSobe').disabled=!pilha.length;
    $('#odLista').innerHTML=pastas.map(x=>`<div class="list-item" style="cursor:pointer" data-id="${x.id}"><span class="grow">📁 ${esc(x.name)}</span><span class="muted" style="font-size:12px">${x.folder.childCount}</span></div>`).join('') + arqs.map(x=>`<div class="list-item muted" style="font-size:13px">📄 ${esc(x.name)}</div>`).join('') || '<div class="empty">Pasta vazia.</div>';
    $('#odLista').querySelectorAll('[data-id]').forEach(d=>d.onclick=()=>{ pilha.push(atual); atual=pastas.find(x=>x.id===d.dataset.id); cam.push(atual.name); desenhar(); });
  };
  abrirModal(`<h3>${esc(opts.titulo||'Escolher a pasta deste processo')}</h3><p class="muted" style="font-size:12.5px;margin:-4px 0 8px">Clique nas pastas para entrar. Os arquivos aparecem em cinza, só para orientação. Quando estiver na pasta certa, clique em "Usar esta pasta".</p>
    <div class="row" style="margin-bottom:8px"><button class="btn sm" id="odSobe">‹ Voltar</button><b class="grow" id="odAqui"></b></div>
    <div id="odLista" style="max-height:50vh;overflow:auto;border:1px solid var(--line);border-radius:8px"></div>
    <div class="modal-actions"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="odUsar">Usar esta pasta</button></div>`, {medio:true});
  $('#odSobe').onclick=()=>{ if(pilha.length){ atual=pilha.pop(); cam.pop(); desenhar(); } };
  $('#odUsar').onclick=async()=>{ if(opts.aoUsar){ if(await opts.aoUsar(atual, cam.slice())!==false){ modalSujo=false; fecharModal(); } return; }
    await odLembrarPasta(p.id, atual.id); OD_NAV[p.id]=[]; modalSujo=false; fecharModal(); toast('Pasta ligada ao processo.'); odAbaProcesso(p); };
  desenhar();
}

/* ---------- documentos assinados → OneDrive ---------- */
function odTiposDoc(titulo){
  const t=odSemAcento(titulo).toLowerCase(), r=[];
  if(/contrato/.test(t)) r.push('Contratos');
  if(/procura/.test(t)) r.push('Procurações');
  if(/declara/.test(t)) r.push('Declarações');
  if(/substabelec/.test(t)) r.push('Substabelecimentos');
  return r.length ? r : ['Outros'];
}
const odJaCopiado = a => (a.eventos||[]).some(e=>e.e==='onedrive');
let odSincronizando=false;
window.odSincronizarAssinados = async (manual) => {
  if(odSincronizando || !ehDono()) return;
  if(!manual && !odCfg().auto) return;
  const token=await odTokenSilencioso(); if(!token){ if(manual) toast('Conecte o OneDrive primeiro (Configurações).'); return; }
  odSincronizando=true;
  try{
    if(!S.assinaturas && window.carregarAssinaturas) await carregarAssinaturas();
    const pend=(S.assinaturas||[]).filter(a=>a.status==='assinado' && a.arquivo_assinado && !odJaCopiado(a));
    if(!pend.length){ if(manual) toast('Nenhum documento assinado novo para copiar.'); return; }
    let ok=0, falha=0;
    for(const a of pend){
      try{
        const d=await sb.storage.from('assinaturas').download(a.arquivo_assinado); if(d.error) throw d.error;
        const blob=new Blob([d.data],{type:'application/pdf'}), cli=byId(S.clientes,a.cliente_id);
        const nome=odNome(`${(a.assinado_em||a.created_at).slice(0,10)} - ${a.titulo}${cli?' - '+cli.nome:''}`)+'.pdf';
        const destinos=[];
        for(const tipo of odTiposDoc(a.titulo)){ const segs=odDirAss().concat([tipo]);
          const pasta=await odGarantirPasta(token, segs); const it=await odEnviar(token, pasta.id, nome, blob); destinos.push(segs.join('/')+'/'+(it?.name||nome)); }
        const ev=(a.eventos||[]).concat([{t:new Date().toISOString(), e:'onedrive', motivo:destinos.join(' · ')}]);
        const r=await sb.from('assinaturas').update({eventos:ev}).eq('id',a.id); if(r.error) throw r.error;
        a.eventos=ev; ok++;
      }catch(e){ falha++; console.warn('OneDrive', a.id, e); }
    }
    if(ok) toast(`${ok} documento(s) assinado(s) copiado(s) para o OneDrive.`+(falha?` ${falha} falharam; tento de novo depois.`:''));
    else if(falha) toast('Não consegui copiar os documentos assinados para o OneDrive. Tento de novo depois.');
    if(S.view==='p_assinaturas' || S.view==='p_config') render();
  } finally { odSincronizando=false; }
};
// confere logo depois de entrar e a cada 10 minutos (pega as assinaturas feitas enquanto o sistema está aberto)
window.odAposIniciar = () => { if(!ehDono()) return; setTimeout(()=>odSincronizarAssinados(), 4000);
  setInterval(async()=>{ if(document.hidden || !odCfg().auto || !(await odTokenSilencioso())) return; if(window.carregarAssinaturas) await carregarAssinaturas(); odSincronizarAssinados(); }, 10*60*1000); };

/* ---------- quadro na aba Configurações ---------- */
window.odCardConfig = () => { const c=odCfg(), conta=odConta();
  const pend=(S.assinaturas||[]).filter(a=>a.status==='assinado'&&a.arquivo_assinado&&!odJaCopiado(a)).length;
  return `<div class="card" style="margin-bottom:14px"><h3>OneDrive</h3>
    <p class="muted" style="font-size:13px;margin:0 0 10px">Os arquivos ficam no <b>seu</b> OneDrive (o espaço usado é o dele). Cada processo ganha a aba <b>Arquivos</b>, e os documentos assinados pelos clientes são copiados sozinhos para a pasta de assinados, separados por tipo (Contratos, Procurações, Declarações…).</p>
    <div class="row" style="margin-bottom:12px" id="odStatus"><span class="muted">Verificando a conexão...</span></div>
    <div class="fgrid">
      <label class="f s2"><span>Pasta do escritório (no OneDrive; tudo começa a partir dela)</span><span class="row" style="flex-wrap:nowrap"><input id="odCfgRaiz" value="${esc(c.raiz)}" placeholder="Ex.: Barbosa e Biondi Advogados">${conta?'<button class="btn sm" type="button" onclick="odEscolherCfg(\'odCfgRaiz\')">Escolher…</button>':''}</span></label>
      <label class="f"><span>Pasta dos clientes (dentro da pasta do escritório)</span><span class="row" style="flex-wrap:nowrap"><input id="odCfgCli" value="${esc(c.clientes)}" placeholder="vazio = as letras ficam direto na pasta do escritório">${conta?'<button class="btn sm" type="button" onclick="odEscolherCfg(\'odCfgCli\')">Escolher…</button>':''}</span></label>
      <label class="f"><span>Pasta dos documentos assinados (dentro da pasta do escritório)</span><span class="row" style="flex-wrap:nowrap"><input id="odCfgAss" value="${esc(c.assinados)}" placeholder="Ex.: Documentos assinados">${conta?'<button class="btn sm" type="button" onclick="odEscolherCfg(\'odCfgAss\')">Escolher…</button>':''}</span></label></div>
    <p class="muted" style="font-size:12.5px;margin:0 0 8px">Pasta de cada processo: <code>${esc(odDirCli().join(' / ')||'OneDrive')} / letra / cliente / número do processo</code>. Assinados: <code>${esc(odDirAss().join(' / '))} / Contratos, Procurações…</code>. Se for diferente, use "Trocar pasta" na aba Arquivos do processo.</p>
    <label class="chk"><input type="checkbox" id="odCfgAuto" ${c.auto?'checked':''}> Copiar sozinho para o OneDrive cada documento assinado</label>
    ${conta?`<div class="row" id="odCopiar" style="display:none"><button class="btn sm" onclick="odSincronizarAssinados(true)">Copiar agora</button><span class="muted" style="font-size:12.5px">${pend?pend+' documento(s) assinado(s) ainda não copiado(s).':'Todos os documentos assinados já estão no OneDrive.'}</span></div>`:''}</div>`;
};
// só mostra "Conectado" se a Microsoft liberar o acesso aos arquivos sem pedir login de novo
window.odStatusConfig = async () => { const el=$('#odStatus'); if(!el || el.dataset.ok) return; el.dataset.ok='1';
  const conta=odConta(), token=conta && await odTokenSilencioso(); if($('#odStatus')!==el) return;
  el.innerHTML = token ? `<span class="pill ok">Conectado</span> <span class="muted">${esc(conta.username||'')}</span> <button class="btn sm" onclick="odDesconectar()">Desconectar</button>`
    : conta ? `<span class="pill wait">Falta autorizar o acesso aos arquivos</span> <span class="muted">${esc(conta.username||'')}</span> <button class="btn sm pri" onclick="odConectar()">Autorizar</button>`
    : `<span class="pill neu">Não conectado</span> <button class="btn sm pri" onclick="odConectar()">Conectar ao OneDrive</button>`;
  if(token && $('#odCopiar')) $('#odCopiar').style.display=''; };
new MutationObserver(()=>{ if($('#odStatus') && !$('#odStatus').dataset.ok) odStatusConfig(); }).observe(document.getElementById('view'),{childList:true});
// botão "Escolher…" das Configurações: navega no OneDrive e preenche o caminho
window.odEscolherCfg = async campo => {
  const token=await odTokenSilencioso(); if(!token){ toast('Autorize o acesso ao OneDrive primeiro.'); return; }
  const raiz=odCaminho($('#odCfgRaiz').value), ehRaiz=campo==='odCfgRaiz';
  if(!ehRaiz){ try{ await odItemPorCaminho(token, raiz); }catch(e){ toast('Não encontrei a pasta do escritório "'+raiz.join('/')+'" no OneDrive. Escolha-a de novo pelo botão Escolher… ao lado dela.'); return; } }
  await odEscolherPasta(token, null, { titulo: ehRaiz?'Escolher a pasta do escritório':'Escolher a pasta (dentro da pasta do escritório)',
    inicio: ehRaiz ? [[]] : [raiz, []],
    aoUsar: (it, cam) => {
      if(ehRaiz){ $('#odCfgRaiz').value=cam.join('/'); }
      else { const igual=(a,b)=>a.normalize('NFC').toLowerCase()===b.normalize('NFC').toLowerCase();
        const ok=raiz.length<=cam.length && raiz.every((s,i)=>igual(s,cam[i]));
        if(!ok){ toast('Escolha uma pasta que fique dentro da pasta do escritório.'); return false; }
        $('#'+campo).value=cam.slice(raiz.length).join('/'); }
      toast('Caminho preenchido. Clique em "Salvar configurações".'); } });
};
window.odLerConfig = () => ({ raiz:odCaminho($('#odCfgRaiz').value).join('/'), clientes:odCaminho($('#odCfgCli').value).join('/'), assinados:odCaminho($('#odCfgAss').value).join('/')||OD_PADRAO.assinados, auto:$('#odCfgAuto').checked });
