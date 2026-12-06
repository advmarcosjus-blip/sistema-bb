/* =====================================================================
   CONFIGURAÇÕES DO SISTEMA (só o administrador altera; todos usam)
   Guardadas em escritorio.config (migração 40). Sem a migração, valem os padrões.
   ===================================================================== */
const CFG_PADRAO = {
  tipos_ev: Object.entries(TIPOS_EV).map(([k,t])=>({k, t, cor:COR_EV[k]||'#5f6670'})),
  sistemas: SISTEMAS.slice(), polos: POLOS.slice(),
};
let CFG = JSON.parse(JSON.stringify(CFG_PADRAO)), CFG_OK = false;
const TIPOS_EV_TODOS = {...TIPOS_EV};          // inclui os tipos ocultos (para mostrar compromissos antigos)
const nomeTipoEv = k => TIPOS_EV_TODOS[k] || k || '';
function aplicarConfig(){
  const tipos = Array.isArray(CFG.tipos_ev) && CFG.tipos_ev.length ? CFG.tipos_ev : CFG_PADRAO.tipos_ev;
  Object.keys(TIPOS_EV).forEach(k=>delete TIPOS_EV[k]);
  tipos.forEach(x=>{ TIPOS_EV_TODOS[x.k]=x.t; COR_EV[x.k]=x.cor||'#5f6670'; if(!x.oculto) TIPOS_EV[x.k]=x.t; });
  const lista = (dst, src) => { if(Array.isArray(src) && src.length) dst.splice(0, dst.length, ...src); };
  lista(SISTEMAS, CFG.sistemas); lista(POLOS, CFG.polos);
}
async function carregarConfig(){
  try{ const r = await sb.from('escritorio').select('config').limit(1).maybeSingle();
    if(!r.error){ CFG_OK = true; if(r.data && r.data.config) CFG = Object.assign(JSON.parse(JSON.stringify(CFG_PADRAO)), r.data.config); }
  }catch(e){}
  aplicarConfig();
}
const slugTipo = t => t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40) || 'tipo';

VIEWS.p_config = () => {
  if(!ehDono()){ $('#view').innerHTML='<div class="card empty">Somente o administrador acessa esta tela.</div>'; return; }
  const tipos = JSON.parse(JSON.stringify(CFG.tipos_ev && CFG.tipos_ev.length ? CFG.tipos_ev : CFG_PADRAO.tipos_ev));
  const usados = k => S.eventos.filter(e=>e.tipo===k).length;
  const linhaTipo = (x,i) => `<tr data-i="${i}">
    <td style="width:52px"><input type="color" class="cfgCor" value="${esc(x.cor||'#5f6670')}" style="width:40px;height:32px;padding:2px;border:1px solid var(--line);border-radius:6px;background:#fff"></td>
    <td><input class="cfgNome" value="${esc(x.t)}" maxlength="40" style="width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:7px;background:#fff"></td>
    <td class="muted" style="font-size:12.5px;white-space:nowrap">${usados(x.k)} compromisso(s)</td>
    <td style="white-space:nowrap">${x.k==='prazo'?'<span class="muted" style="font-size:12.5px">sempre ativo</span>':`<label class="chk" style="margin:0"><input type="checkbox" class="cfgAtivo" ${x.oculto?'':'checked'}> Em uso</label>`}</td>
    <td class="num" style="white-space:nowrap"><button class="btn sm cfgSobe" ${i?'':'disabled'} title="Subir">↑</button> <button class="btn sm cfgDesce" ${i<tipos.length-1?'':'disabled'} title="Descer">↓</button>
      ${!usados(x.k) && x.k!=='prazo' && x.novo ? '<button class="btn sm cfgTira" title="Remover">✕</button>' : ''}</td></tr>`;
  const desenhar = () => {
    $('#view').innerHTML = `${CFG_OK?'':`<div class="card" style="margin-bottom:14px;border-color:#e0b252;background:#fff8e6"><b>Falta um passo no banco de dados.</b>
      <p style="margin:6px 0 0;font-size:13px">As configurações ainda não podem ser salvas. É preciso rodar a migração <b>migracao_40_configuracoes.sql</b> no Supabase (SQL Editor). Até lá, o sistema usa as listas padrão.</p></div>`}
    <div class="card" style="margin-bottom:14px"><h3>Tipos de compromisso da agenda</h3>
      <p class="muted" style="font-size:13px;margin:0 0 10px">Aparecem ao cadastrar um compromisso e nos filtros da agenda. Desmarcar "Em uso" tira o tipo da lista, mas os compromissos já cadastrados continuam com ele.</p>
      <table><thead><tr><th>Cor</th><th>Nome</th><th>Uso</th><th></th><th></th></tr></thead><tbody id="cfgTipos">${tipos.map(linhaTipo).join('')}</tbody></table>
      <div class="row" style="margin-top:10px"><input id="cfgNovo" placeholder="Novo tipo (ex.: Sessão de julgamento)" maxlength="40" style="width:320px;max-width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:7px;background:#fff"><button class="btn sm" id="cfgAdd">+ Adicionar tipo</button></div></div>
    <div class="g2" style="margin-bottom:14px">
      <div class="card"><h3>Sistemas processuais</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Um por linha. Aparecem no cadastro do processo.</p>
        <textarea id="cfgSis" rows="10" style="width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:7px;background:#fff">${esc(SISTEMAS.join('\n'))}</textarea></div>
      <div class="card"><h3>Polos do cliente</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Um por linha. Sugestões no cadastro do processo.</p>
        <textarea id="cfgPolos" rows="10" style="width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:7px;background:#fff">${esc(POLOS.join('\n'))}</textarea></div>
    </div>
    ${window.odCardConfig?odCardConfig():''}
    <div class="row"><button class="btn pri" id="cfgSalvar" ${CFG_OK?'':'disabled'}>Salvar configurações</button><button class="btn" id="cfgPadrao">Voltar ao padrão</button><span class="err" id="cfgErr" style="margin:0"></span></div>`;
    const ler = () => document.querySelectorAll('#cfgTipos tr').forEach(tr=>{ const x=tipos[tr.dataset.i];
      x.t=tr.querySelector('.cfgNome').value.trim(); x.cor=tr.querySelector('.cfgCor').value; const a=tr.querySelector('.cfgAtivo'); if(a) x.oculto=!a.checked; else delete x.oculto; });
    const mover = (i,d) => { ler(); [tipos[i],tipos[i+d]]=[tipos[i+d],tipos[i]]; desenhar(); };
    document.querySelectorAll('#cfgTipos tr').forEach(tr=>{ const i=Number(tr.dataset.i);
      tr.querySelector('.cfgSobe').onclick=()=>mover(i,-1); tr.querySelector('.cfgDesce').onclick=()=>mover(i,1);
      const t=tr.querySelector('.cfgTira'); if(t) t.onclick=()=>{ ler(); tipos.splice(i,1); desenhar(); }; });
    const add = () => { const t=$('#cfgNovo').value.trim(); if(!t) return; ler();
      if(tipos.some(x=>x.t.toLowerCase()===t.toLowerCase())){ $('#cfgErr').textContent='Já existe um tipo com esse nome.'; return; }
      let k=slugTipo(t), n=2; while(tipos.some(x=>x.k===k)) k=slugTipo(t)+'_'+(n++);
      tipos.push({k, t, cor:'#6a4c93', novo:true}); desenhar(); };
    $('#cfgAdd').onclick=add; $('#cfgNovo').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); add(); } };
    $('#cfgPadrao').onclick=()=>confirmar('Voltar todas as listas ao padrão do sistema? Os tipos criados por você deixam de aparecer na lista (os compromissos já cadastrados continuam).', async()=>{ await salvar({...JSON.parse(JSON.stringify(CFG_PADRAO)), ...(CFG.onedrive?{onedrive:CFG.onedrive}:{})}); });
    $('#cfgSalvar').onclick=async()=>{ ler();
      if(tipos.some(x=>!x.t)){ $('#cfgErr').textContent='Todo tipo precisa de um nome.'; return; }
      const linhas = id => [...new Set($(id).value.split('\n').map(s=>s.trim()).filter(Boolean))];
      const sis=linhas('#cfgSis'), pol=linhas('#cfgPolos');
      if(!sis.length || !pol.length){ $('#cfgErr').textContent='As listas não podem ficar vazias.'; return; }
      await salvar({...CFG, tipos_ev:tipos.map(({novo,...x})=>x), sistemas:sis, polos:pol, ...(window.odLerConfig&&$('#odCfgCli')?{onedrive:odLerConfig()}:{})}); };
  };
  const salvar = async novo => {
    const r = await sb.from('escritorio').update({config:novo}).eq('id',1).select('config');
    if(r.error || !r.data || !r.data.length){ $('#cfgErr').textContent='Não foi possível salvar'+(r.error?': '+r.error.message:'. Confira se a migração 40 foi rodada no Supabase.'); return; }
    CFG = Object.assign(JSON.parse(JSON.stringify(CFG_PADRAO)), r.data[0].config); aplicarConfig(); toast('Configurações salvas.'); desenhar();
  };
  desenhar();
};
