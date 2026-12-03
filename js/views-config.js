// Tela de Configurações: conta/sincronização, notificações, preferências, categorias e backup.
import * as store from './store.js';
import * as T from './tasks.js';
import * as UI from './ui.js';
import * as settings from './settings.js';
import * as sync from './sync.js';
import * as notify from './notify.js';
import { icone } from './ui.js';
import { esc, uid, baixarArquivo, hoje, formatarDataHora } from './util.js';

export const VERSAO_APP = '1.0.0';
let instalarEvento = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalarEvento = e; document.body.classList.add('pode-instalar'); });
window.addEventListener('appinstalled', () => { instalarEvento = null; document.body.classList.remove('pode-instalar'); UI.aviso('Aplicativo instalado ✿', { tipo: 'sucesso' }); });
export const podeInstalar = () => !!instalarEvento;
export async function instalar() {
  if (!instalarEvento) {
    UI.abrirModal({
      titulo: 'Instalar o aplicativo', classe: 'modal-pequeno',
      conteudo: `<ol class="passos">
        <li><strong>Android (Chrome):</strong> toque nos três pontinhos ⋮ e em <em>Instalar app</em> ou <em>Adicionar à tela inicial</em>.</li>
        <li><strong>Computador (Chrome/Edge):</strong> clique no ícone de instalar na barra de endereço (monitor com seta) ou no menu ⋮ › <em>Instalar Meu Planner</em>.</li>
        <li><strong>iPhone (Safari):</strong> toque em Compartilhar › <em>Adicionar à Tela de Início</em>.</li></ol>
        <p class="dica">Se o planner já está instalado, essa opção não aparece.</p>`,
    });
    return;
  }
  instalarEvento.prompt();
  await instalarEvento.userChoice;
  instalarEvento = null;
}

let desligarStatus = null;

export async function configuracoes(el) {
  const st = sync.status();
  const perm = notify.permissao();
  const push = await notify.estadoPush().catch(() => ({ suportado: false }));
  const prox = notify.proximos(5);
  const cats = T.categorias();
  const sb = settings.supabase();
  const origem = settings.origemConfig();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  const permTxt = { granted: '<span class="ok">Permitidas</span>', denied: '<span class="erro">Bloqueadas no navegador</span>', default: '<span class="alerta">Ainda não autorizadas</span>', unsupported: '<span class="erro">Não suportadas neste navegador</span>' }[perm];

  el.innerHTML = `
    <header class="cabecalho"><div><h1>Configurações</h1><p class="subtitulo">Conta, notificações, backup e preferências</p></div></header>

    <section class="cartao cfg" id="cfg-sync">
      <h2 class="titulo-secao">${icone('nuvem')} Sincronização entre aparelhos</h2>
      ${!sb ? `
        <p>A sincronização ainda não foi configurada. Seus dados estão salvos <strong>apenas neste aparelho</strong>.</p>
        <p class="dica">Para usar no celular e no computador com tudo sincronizado, siga o passo “Supabase” do guia (README) e preencha as variáveis no GitHub — ou cole os dados em <em>Avançado</em>, abaixo.</p>`
      : st.conectado ? `
        <p class="status-linha"><span class="bolinha ok"></span>Conectada como <strong>${esc(st.email)}</strong></p>
        <p class="dica" id="syncInfo">${st.ocupado ? 'Sincronizando…' : st.ultima ? 'Última sincronização: ' + formatarDataHora(st.ultima) : 'Ainda não sincronizado.'}</p>
        ${st.erro ? `<p class="erro-form">${esc(st.erro)}</p>` : ''}
        <div class="botoes-linha">
          <button class="btn btn-primario" id="syncAgora">${icone('repetir')} Sincronizar agora</button>
          <button class="btn btn-suave" id="syncSair">${icone('sair')} Sair da conta</button>
        </div>`
      : `
        <p>Entre com sua conta para sincronizar suas tarefas entre o celular e o computador.</p>
        ${st.erro ? `<p class="erro-form">${esc(st.erro)}</p>` : ''}
        <form id="formLogin" class="form-login">
          <div class="campo"><label for="lgEmail">E-mail</label><input id="lgEmail" type="email" autocomplete="email" required></div>
          <div class="campo"><label for="lgSenha">Senha</label><input id="lgSenha" type="password" autocomplete="current-password" minlength="6" required></div>
          <div class="botoes-linha">
            <button class="btn btn-primario" type="submit" data-modo="entrar">Entrar</button>
            <button class="btn btn-suave" type="submit" data-modo="cadastrar">Criar conta</button>
            <button class="btn-link" type="button" id="esqueci">Esqueci a senha</button>
          </div>
        </form>
        <p class="dica">As tarefas que já estão neste aparelho serão enviadas para a sua conta ao entrar.</p>`}
    </section>

    <section class="cartao cfg" id="cfg-notif">
      <h2 class="titulo-secao">${icone('sino')} Lembretes e notificações</h2>
      <p class="status-linha">Permissão: ${permTxt}</p>
      <div class="botoes-linha">
        ${perm !== 'granted' && perm !== 'unsupported' ? `<button class="btn btn-primario" id="pedirPerm">Permitir notificações</button>` : ''}
        ${perm !== 'unsupported' ? `<button class="btn btn-suave" id="testarNotif">Enviar notificação de teste</button>` : ''}
      </div>
      <label class="interruptor"><input type="checkbox" id="notLocais" ${settings.get('notificacoesLocais') ? 'checked' : ''}><span class="trilho"></span><span>Avisar enquanto o planner estiver aberto (ou em segundo plano)</span></label>

      <h3 class="titulo-mini">Notificações com o app fechado (push)</h3>
      ${!push.suportado ? '<p class="dica">Este navegador não suporta notificações push.</p>' : `
        <p class="status-linha"><span class="bolinha ${push.ativo ? 'ok' : ''}"></span>${push.ativo ? 'Ativadas neste aparelho' : 'Desativadas neste aparelho'}</p>
        ${!push.temChave ? '<p class="dica">Falta configurar a chave VAPID e a função no Supabase (veja o guia, passo “Notificações push”).</p>' : ''}
        ${!push.conectado ? '<p class="dica">Entre na sua conta (acima) para ativar.</p>' : ''}
        <div class="botoes-linha">
          ${push.ativo ? '<button class="btn btn-suave" id="pushOff">Desativar neste aparelho</button>' : `<button class="btn btn-primario" id="pushOn" ${push.temChave && push.conectado ? '' : 'disabled'}>Ativar push neste aparelho</button>`}
        </div>
        <p class="dica">Ative em cada aparelho (celular e computador). No Android, instale o app na tela inicial para melhor resultado. No computador, o navegador precisa estar aberto (pode estar minimizado).</p>`}

      <h3 class="titulo-mini">Próximos lembretes</h3>
      ${prox.length ? `<ul class="lista-simples">${prox.map(({ t, quando }) => `<li><span>${esc(t.title)}</span><small>${formatarDataHora(new Date(quando).toISOString())}</small></li>`).join('')}</ul>` : '<p class="vazio">Nenhum lembrete agendado.</p>'}
    </section>

    <section class="cartao cfg">
      <h2 class="titulo-secao">${icone('config')} Preferências</h2>
      <label class="interruptor"><input type="checkbox" id="moverPend" ${settings.get('moverPendencias') ? 'checked' : ''}><span class="trilho"></span><span>Transferir automaticamente para hoje as tarefas não concluídas dos dias anteriores (aparecem em “Pendências transferidas”)</span></label>
      <div class="linha-2">
        <div class="campo"><label for="antPad">Antecedência padrão dos lembretes</label><select id="antPad">${Object.entries(T.ANTECEDENCIAS).map(([k, v]) => `<option value="${k}" ${String(settings.get('antecedenciaPadrao')) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="campo"><label for="horaPad">Horário padrão do lembrete</label><input type="time" id="horaPad" value="${esc(settings.get('horaPadrao'))}"></div>
      </div>
    </section>

    <section class="cartao cfg">
      <h2 class="titulo-secao">${icone('grade')} Categorias</h2>
      <ul class="lista-categorias">
        ${cats.map(c => `<li data-cat="${esc(c.id)}"><input type="color" value="${esc(c.cor)}" aria-label="Cor"><input class="cat-nome" value="${esc(c.nome)}" maxlength="40" aria-label="Nome da categoria"><span class="cat-qtd">${T.todas().filter(t => t.category === c.id).length}</span><button class="btn-icone mini" data-excluir-cat aria-label="Excluir categoria">${icone('lixo')}</button></li>`).join('')}
      </ul>
      <form id="novaCat" class="nova-cat"><input type="color" id="ncCor" value="#E8B4D8" aria-label="Cor"><input id="ncNome" placeholder="Nova categoria" maxlength="40" aria-label="Nome da nova categoria"><button class="btn btn-suave" type="submit">${icone('mais')} Adicionar</button></form>
    </section>

    <section class="cartao cfg">
      <h2 class="titulo-secao">${icone('baixar')} Backup e restauração</h2>
      <p class="dica">Os dados são salvos automaticamente. Mesmo assim, guarde um backup de vez em quando.</p>
      <div class="botoes-linha">
        <button class="btn btn-primario" id="expJson">${icone('baixar')} Exportar backup (.json)</button>
        <button class="btn btn-suave" id="expCsv">${icone('baixar')} Exportar tarefas (planilha .csv)</button>
        <label class="btn btn-suave">${icone('subir')} Importar backup<input type="file" id="impJson" accept=".json,application/json" hidden></label>
      </div>
      <p class="dica">Último backup exportado: ${store.getMeta('ultimoBackup') ? formatarDataHora(store.getMeta('ultimoBackup')) : 'nunca'}</p>
    </section>

    <section class="cartao cfg">
      <h2 class="titulo-secao">${icone('instalar')} Aplicativo</h2>
      <p class="status-linha">${standalone ? '<span class="bolinha ok"></span>Aberto como aplicativo instalado' : 'Aberto no navegador'}</p>
      ${standalone ? '' : `<button class="btn btn-primario" id="btInstalar">${icone('instalar')} Instalar na tela inicial</button>`}
      <p class="dica">Versão ${VERSAO_APP}</p>
    </section>

    <details class="cartao cfg avancado">
      <summary><h2 class="titulo-secao">${icone('filtro')} Avançado</h2></summary>
      <p class="dica">Configuração atual do Supabase: <strong>${origem === 'manual' ? 'preenchida manualmente neste aparelho' : origem === 'github' ? 'vinda do GitHub (env.js)' : 'não configurada'}</strong>.
      Use os campos abaixo apenas se preferir não usar as variáveis do GitHub. São dados <em>públicos</em> (URL, chave anon e chave pública VAPID). Nunca cole aqui a service_role nem a chave privada VAPID.</p>
      <form id="formAvancado">
        <div class="campo"><label for="avUrl">URL do projeto Supabase</label><input id="avUrl" placeholder="https://xxxx.supabase.co" value="${esc(settings.get('supabaseUrl'))}"></div>
        <div class="campo"><label for="avKey">Chave pública (anon / publishable)</label><input id="avKey" value="${esc(settings.get('supabaseKey'))}"></div>
        <div class="campo"><label for="avVapid">Chave pública VAPID</label><input id="avVapid" value="${esc(settings.get('vapidPublic'))}"></div>
        <div class="botoes-linha"><button class="btn btn-primario" type="submit">Salvar e recarregar</button></div>
      </form>

      <h3 class="titulo-mini">Gerar chaves VAPID (para push)</h3>
      <p class="dica">Gere uma única vez. A <strong>pública</strong> vai no GitHub (variável VAPID_PUBLIC_KEY). A <strong>privada</strong> vai somente nos segredos do Supabase (VAPID_PRIVATE_KEY) — nunca no GitHub.</p>
      <button class="btn btn-suave" id="gerarVapid">Gerar par de chaves</button>
      <div id="vapidSaida"></div>

      <h3 class="titulo-mini">Zona de cuidado</h3>
      <button class="btn btn-perigo" id="apagarLocal">${icone('lixo')} Apagar dados deste aparelho</button>
      <p class="dica">Remove os dados apenas deste aparelho. Se você usa sincronização, eles voltam ao entrar novamente.</p>
    </details>`;

  ligar(el);
  desligarStatus?.();
  let primeiro = true;
  desligarStatus = sync.onStatus(s => {
    if (primeiro) { primeiro = false; return; }
    const info = el.querySelector('#syncInfo');
    if (info) info.textContent = s.ocupado ? 'Sincronizando…' : s.ultima ? 'Última sincronização: ' + formatarDataHora(s.ultima) : '';
  });
}

function ligar(el) {
  const rerender = () => configuracoes(el);
  const $ = s => el.querySelector(s);

  // ---- conta
  const form = $('#formLogin');
  if (form) {
    let modo = 'entrar';
    form.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => { modo = b.dataset.modo; }));
    form.onsubmit = async e => {
      e.preventDefault();
      const email = $('#lgEmail').value.trim(), senha = $('#lgSenha').value;
      const botoes = form.querySelectorAll('button'); botoes.forEach(b => b.disabled = true);
      try {
        if (modo === 'cadastrar') {
          const r = await sync.cadastrar(email, senha);
          UI.aviso(r.precisaConfirmar ? 'Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.' : 'Conta criada e conectada ✿', { tipo: 'sucesso', tempo: 7000 });
        } else {
          await sync.entrar(email, senha);
          UI.aviso('Conectada! Sincronizando…', { tipo: 'sucesso' });
        }
        setTimeout(rerender, 400);
      } catch (err) {
        UI.aviso(err.message, { tipo: 'erro', tempo: 6000 });
      } finally { botoes.forEach(b => b.disabled = false); }
    };
    $('#esqueci').onclick = async () => {
      const email = $('#lgEmail').value.trim();
      if (!email) { UI.aviso('Digite seu e-mail no campo acima.'); return; }
      try { await sync.recuperarSenha(email); UI.aviso('Enviamos um link para redefinir a senha.', { tipo: 'sucesso' }); }
      catch (err) { UI.aviso(err.message, { tipo: 'erro' }); }
    };
  }
  $('#syncAgora')?.addEventListener('click', async () => { await sync.sincronizar(); const s = sync.status(); UI.aviso(s.erro || 'Sincronizado ✿', { tipo: s.erro ? 'erro' : 'sucesso', tempo: s.erro ? 7000 : 3000 }); rerender(); });
  $('#syncSair')?.addEventListener('click', async () => {
    const pend = store.pendentesEnvio().length;
    const ok = await UI.confirmar(pend ? `Há ${pend} alteração(ões) ainda não enviadas. Sair mesmo assim? Elas continuam neste aparelho.` : 'Sair da conta neste aparelho? Seus dados continuam salvos aqui.', { titulo: 'Sair', ok: 'Sair' });
    if (!ok) return;
    try { await notify.desativarPush(); } catch {}
    await sync.sair();
    rerender();
  });

  // ---- notificações
  $('#pedirPerm')?.addEventListener('click', async () => {
    try { await notify.pedirPermissao(); UI.aviso('Notificações permitidas ✿', { tipo: 'sucesso' }); notify.verificar(); } catch (e) { UI.aviso(e.message, { tipo: 'erro', tempo: 7000 }); }
    rerender();
  });
  $('#testarNotif')?.addEventListener('click', async () => { try { await notify.testar(); } catch (e) { UI.aviso(e.message, { tipo: 'erro', tempo: 7000 }); } });
  $('#notLocais').onchange = e => settings.set('notificacoesLocais', e.target.checked);
  $('#pushOn')?.addEventListener('click', async e => {
    e.target.disabled = true;
    try { await notify.ativarPush(); UI.aviso('Push ativado neste aparelho ✿', { tipo: 'sucesso' }); }
    catch (err) { UI.aviso(err.message || 'Não foi possível ativar.', { tipo: 'erro', tempo: 8000 }); }
    rerender();
  });
  $('#pushOff')?.addEventListener('click', async () => { await notify.desativarPush(); UI.aviso('Push desativado neste aparelho.'); rerender(); });

  // ---- preferências
  $('#moverPend').onchange = e => {
    settings.set('moverPendencias', e.target.checked);
    if (e.target.checked) { const n = T.transferirPendencias(); UI.aviso(n ? `${n} tarefa(s) transferida(s) para hoje.` : 'Ativado. Nada para transferir agora.'); }
  };
  $('#antPad').onchange = e => settings.set('antecedenciaPadrao', Number(e.target.value));
  $('#horaPad').onchange = e => settings.set('horaPadrao', e.target.value || '09:00');

  // ---- categorias
  el.querySelectorAll('[data-cat]').forEach(li => {
    const id = li.dataset.cat;
    const salvar = () => {
      const c = store.get('categories', id);
      const nome = li.querySelector('.cat-nome').value.trim();
      if (!c || !nome) return;
      store.save('categories', { ...c, nome, cor: li.querySelector('input[type=color]').value }, { silencioso: true });
      store.emitirEvento({ tipo: 'mudanca', colecao: 'categories', origem: 'config' });
    };
    li.querySelector('.cat-nome').onchange = salvar;
    li.querySelector('input[type=color]').onchange = salvar;
    li.querySelector('[data-excluir-cat]').onclick = async () => {
      const usadas = T.todas().filter(t => t.category === id);
      const ok = await UI.confirmar(usadas.length ? `Excluir a categoria? ${usadas.length} tarefa(s) ficarão sem categoria (não serão apagadas).` : 'Excluir esta categoria?', { titulo: 'Excluir categoria', ok: 'Excluir', perigo: true });
      if (!ok) return;
      store.saveMany('tasks', usadas.map(t => ({ ...t, category: '' })));
      store.remove('categories', id);
      rerender();
    };
  });
  $('#novaCat').onsubmit = e => {
    e.preventDefault();
    const nome = $('#ncNome').value.trim();
    if (!nome) return;
    store.save('categories', { id: uid(), nome, cor: $('#ncCor').value, order: T.categorias().length });
    rerender();
  };

  // ---- backup
  $('#expJson').onclick = () => {
    baixarArquivo(`meu-planner-backup-${hoje()}.json`, JSON.stringify(store.exportar(), null, 2));
    store.setMeta('ultimoBackup', new Date().toISOString());
    UI.aviso('Backup exportado ✿', { tipo: 'sucesso' });
    setTimeout(rerender, 300);
  };
  $('#expCsv').onclick = () => {
    const c = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cab = ['Tarefa', 'Descrição', 'Data', 'Horário', 'Categoria', 'Prazo', 'Prioridade', 'Status', 'Concluída em', 'Repetir', 'Lembrete'];
    const linhas = T.ordenar(T.todas()).map(t => [
      t.title, t.notes, t.date, t.time, T.categoria(t.category)?.nome || '', t.deadline,
      T.PRIORIDADES[t.priority]?.nome, T.STATUS[t.status]?.nome, t.completedAt ? formatarDataHora(t.completedAt) : '',
      T.RECORRENCIAS[t.recurrence || 'nenhuma'], T.momentoLembrete(t) ? formatarDataHora(new Date(T.momentoLembrete(t)).toISOString()) : '',
    ].map(c).join(';'));
    baixarArquivo(`meu-planner-tarefas-${hoje()}.csv`, '﻿' + [cab.map(c).join(';'), ...linhas].join('\r\n'), 'text/csv;charset=utf-8');
  };
  $('#impJson').onchange = async e => {
    const arq = e.target.files[0];
    e.target.value = '';
    if (!arq) return;
    try {
      const dados = JSON.parse(await arq.text());
      const modo = await UI.confirmar('Como deseja importar este backup?', {
        titulo: 'Importar backup', opcoes: [
          { texto: 'Mesclar com os dados atuais (recomendado)', valor: 'mesclar' },
          { texto: 'Substituir tudo pelo backup', valor: 'substituir', perigo: true },
          { texto: 'Cancelar', valor: '' },
        ],
      });
      if (!modo) return;
      const n = store.importar(dados, modo);
      sync.agendar(300);
      UI.aviso(`Backup importado: ${n} registro(s) restaurado(s).`, { tipo: 'sucesso', tempo: 5000 });
      rerender();
    } catch (err) {
      UI.aviso('Não foi possível importar: ' + (err instanceof SyntaxError ? 'o arquivo não é um JSON válido.' : err.message), { tipo: 'erro', tempo: 7000 });
    }
  };

  // ---- app
  $('#btInstalar')?.addEventListener('click', instalar);

  // ---- avançado
  $('#formAvancado').onsubmit = e => {
    e.preventDefault();
    const url = $('#avUrl').value.trim();
    if (url && !/^https:\/\/.+/.test(url)) { UI.aviso('A URL deve começar com https://', { tipo: 'erro' }); return; }
    const key = $('#avKey').value.trim();
    if (key.startsWith('sb_secret_') || /service_role/.test(atobSeguro(key.split('.')[1] || ''))) { UI.aviso('Essa é a chave service_role (secreta)! Use a chave anon/publishable.', { tipo: 'erro', tempo: 8000 }); return; }
    settings.set('supabaseUrl', url);
    settings.set('supabaseKey', key);
    settings.set('vapidPublic', $('#avVapid').value.trim());
    location.reload();
  };
  $('#gerarVapid').onclick = async () => {
    try {
      const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
      const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
      const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      $('#vapidSaida').innerHTML = `
        <div class="campo"><label>VAPID_PUBLIC_KEY (pública)</label><div class="copiar"><input readonly value="${b64u(pub)}"><button class="btn btn-suave" type="button" data-copiar>Copiar</button></div></div>
        <div class="campo"><label>VAPID_PRIVATE_KEY (privada — só no Supabase)</label><div class="copiar"><input readonly value="${jwk.d}"><button class="btn btn-suave" type="button" data-copiar>Copiar</button></div></div>
        <p class="dica">Copie as duas agora; elas não ficam salvas.</p>`;
      el.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => {
        const inp = b.previousElementSibling;
        try { await navigator.clipboard.writeText(inp.value); UI.aviso('Copiado!'); } catch { inp.select(); document.execCommand('copy'); }
      });
    } catch (err) { UI.aviso('Seu navegador não conseguiu gerar as chaves: ' + err.message, { tipo: 'erro' }); }
  };
  $('#apagarLocal').onclick = async () => {
    const ok = await UI.confirmar('Apagar TODOS os dados deste aparelho? Exporte um backup antes, se não usa sincronização.', { titulo: 'Apagar dados', ok: 'Apagar tudo', perigo: true });
    if (!ok) return;
    try { await notify.desativarPush(); } catch {}
    try { await sync.sair(); } catch {}
    store.apagarTudoLocal();
    location.reload();
  };
}

function atobSeguro(s) {
  try { return atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; }
}
