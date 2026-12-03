// Inicialização, navegação e ligação entre os módulos.
import * as store from './store.js';
import * as T from './tasks.js';
import * as UI from './ui.js';
import * as V from './views.js';
import * as settings from './settings.js';
import * as sync from './sync.js';
import * as notify from './notify.js';
import { configuracoes, instalar } from './views-config.js';
import { icone } from './ui.js';
import { hoje, debounce } from './util.js';

const ROTAS = {
  inicio: { nome: 'Início', icone: 'inicio', render: V.inicio },
  planner: { nome: 'Meu planner', icone: 'planner', render: V.planner },
  calendario: { nome: 'Calendário', icone: 'calendario', render: V.calendario },
  tarefas: { nome: 'Tarefas', icone: 'tarefas', render: V.tarefas },
  pendencias: { nome: 'Pendências', icone: 'pendencias', render: V.pendencias },
  anotacoes: { nome: 'Anotações', icone: 'anotacoes', render: V.anotacoes },
  historico: { nome: 'Histórico', icone: 'historico', render: V.historico },
  config: { nome: 'Configurações', icone: 'config', render: configuracoes },
};
const PRINCIPAIS_MOBILE = ['inicio', 'planner', 'calendario', 'tarefas'];

const conteudo = document.getElementById('conteudo');
let rotaAtual = null;

function lerHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [caminho, qs] = h.split('?');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  return { caminho: caminho || 'inicio', params };
}

function montarNavegacao() {
  const lateral = document.getElementById('navLateral');
  lateral.innerHTML = `
    <div class="marca">${icone('flor')}<span>Meu Planner</span></div>
    ${Object.entries(ROTAS).map(([k, r]) => `<a href="#${k}" data-rota="${k}">${icone(r.icone)}<span>${r.nome}</span>${k === 'pendencias' ? '<i class="badge" id="badgePend" hidden></i>' : ''}</a>`).join('')}
    <div class="nav-rodape"><span id="statusSync" class="status-sync"></span></div>`;
  const inferior = document.getElementById('navInferior');
  inferior.innerHTML = `
    ${PRINCIPAIS_MOBILE.map(k => `<a href="#${k}" data-rota="${k}">${icone(ROTAS[k].icone)}<span>${ROTAS[k].nome.replace('Meu planner', 'Planner')}</span></a>`).join('')}
    <button id="btMaisNav" data-rota-mais>${icone('menu')}<span>Mais</span><i class="badge" id="badgePendMob" hidden></i></button>`;
  document.getElementById('btMaisNav').onclick = () => {
    const outras = Object.keys(ROTAS).filter(k => !PRINCIPAIS_MOBILE.includes(k));
    UI.menuAcoes('Menu', [
      ...outras.map(k => ({ icone: ROTAS[k].icone, texto: ROTAS[k].nome, fn: () => { location.hash = k; } })),
      { icone: 'instalar', texto: 'Instalar aplicativo', fn: instalar },
    ]);
  };
}

function marcarAtivo(rota) {
  document.querySelectorAll('[data-rota]').forEach(a => a.classList.toggle('ativo', a.dataset.rota === rota));
  const mais = document.getElementById('btMaisNav');
  mais?.classList.toggle('ativo', !PRINCIPAIS_MOBILE.includes(rota));
  document.title = `${ROTAS[rota]?.nome || 'Início'} · Meu Planner`;
}

function renderizar({ manterRolagem = false } = {}) {
  let { caminho, params } = lerHash();

  // rotas especiais vindas das notificações
  if (caminho.startsWith('tarefa/') || caminho.startsWith('concluir/')) {
    const [acao, id] = caminho.split('/');
    history.replaceState(null, '', '#inicio');
    caminho = 'inicio';
    const t = T.porId(id);
    if (t && acao === 'concluir') { if (!T.concluida(t)) T.alternarConclusao(t, true); UI.aviso(`“${t.title}” concluída ✿`, { tipo: 'sucesso' }); }
    else if (t) setTimeout(() => UI.formularioTarefa(t), 100);
    else UI.aviso('Essa tarefa não foi encontrada (pode ter sido excluída).');
  }
  if (!ROTAS[caminho]) caminho = 'inicio';
  const mudouRota = caminho !== rotaAtual;
  const y = window.scrollY;
  rotaAtual = caminho;
  marcarAtivo(caminho);
  try {
    const r = ROTAS[caminho].render(conteudo, params);
    if (r?.catch) r.catch(erroTela);
  } catch (e) { erroTela(e); }
  if (mudouRota) { window.scrollTo(0, 0); conteudo.focus({ preventScroll: true }); }
  else if (manterRolagem) window.scrollTo(0, y);
  atualizarBadges();
}

function erroTela(e) {
  console.error(e);
  conteudo.innerHTML = `<div class="vazio-grande">${icone('pendencias')}<p>Algo deu errado ao abrir esta tela.</p><p class="dica">${String(e.message || e)}</p><button class="btn btn-primario" onclick="location.hash='#inicio';location.reload()">Voltar ao início</button></div>`;
}

function atualizarBadges() {
  const n = T.todas().filter(t => T.atrasada(t) || (!T.concluida(t) && (t.status === 'urgente' || t.priority === 'urgente'))).length;
  for (const id of ['badgePend', 'badgePendMob']) {
    const b = document.getElementById(id);
    if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }
  }
}

function atualizarStatusSync(s) {
  const el = document.getElementById('statusSync');
  if (!el) return;
  if (!s.configurado) { el.innerHTML = `${icone('nuvem')} Só neste aparelho`; el.className = 'status-sync'; return; }
  if (!s.conectado) { el.innerHTML = `${icone('nuvem')} <a href="#config">Entrar para sincronizar</a>`; el.className = 'status-sync'; return; }
  el.className = 'status-sync ' + (s.erro ? 'erro' : 'ok');
  el.innerHTML = `${icone('nuvem')} ${s.ocupado ? 'Sincronizando…' : s.erro ? 'Erro na sincronização' : 'Sincronizado'}`;
  el.title = s.erro || s.email || '';
}

// --------- verificações periódicas (virada do dia, pendências) ---------
let diaAtual = hoje();
function verificarDia() {
  if (settings.get('moverPendencias')) T.transferirPendencias();
  if (hoje() !== diaAtual) { diaAtual = hoje(); renderizar({ manterRolagem: true }); }
}

// --------- Service Worker ---------
async function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    const oferecer = w => UI.aviso('Nova versão disponível.', { acao: 'Atualizar', tempo: 15000, aoClicar: () => w.postMessage('ATUALIZAR') });
    if (reg.waiting && navigator.serviceWorker.controller) oferecer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) oferecer(w); });
    });
    let recarregando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregando) { recarregando = true; location.reload(); } });
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data?.tipo === 'abrir' && e.data.url) {
        const u = new URL(e.data.url);
        if (u.hash) location.hash = u.hash; else renderizar();
      }
    });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  } catch (e) { console.warn('Service Worker não registrado', e); }
}

// --------- início ---------
function iniciar() {
  T.garantirCategoriasPadrao();
  if (settings.get('moverPendencias')) T.transferirPendencias();
  montarNavegacao();
  UI.ligarEventosTarefas(conteudo);

  document.getElementById('fab').onclick = () => {
    const { caminho } = lerHash();
    let data = hoje();
    if (caminho === 'calendario') data = document.querySelector('.cal-cel.sel')?.dataset.dt || data;
    UI.formularioTarefa(null, { date: data });
  };
  document.getElementById('fab').innerHTML = icone('mais');

  window.addEventListener('hashchange', () => renderizar());
  const rerender = debounce(() => { if (!UI.modalAberto()) renderizar({ manterRolagem: true }); else pendenteRender = true; }, 120);
  let pendenteRender = false;
  // ao fechar uma janela, atualiza a tela se algo mudou enquanto estava aberta
  window.addEventListener('popstate', () => setTimeout(() => { if (pendenteRender && !UI.modalAberto()) { pendenteRender = false; renderizar({ manterRolagem: true }); } }, 260));

  const enviar = debounce(() => sync.sincronizar(), 1500);
  store.on(ev => {
    if (ev.tipo === 'erro') { UI.aviso(ev.mensagem, { tipo: 'erro', tempo: 8000 }); return; }
    if (ev.tipo !== 'mudanca') return;
    if (ev.colecao === 'categories' && ev.origem === 'config') return;
    rerender();
    if (ev.origem !== 'remoto') enviar();
    notify.verificar();
  });
  sync.onStatus(atualizarStatusSync);

  window.addEventListener('online', () => { UI.aviso('Conexão restabelecida. Sincronizando…'); sync.sincronizar(); });
  window.addEventListener('offline', () => UI.aviso('Sem internet. Suas alterações ficam salvas e serão enviadas depois.', { tempo: 5000 }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { verificarDia(); sync.agendar(300); } });
  setInterval(verificarDia, 60 * 1000);
  setInterval(() => { if (!document.hidden) sync.sincronizar(); }, 2 * 60 * 1000);

  renderizar();
  registrarSW().then(() => notify.iniciar());
  sync.iniciar();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

window.addEventListener('error', e => console.error('Erro:', e.error || e.message));
window.addEventListener('unhandledrejection', e => console.error('Erro assíncrono:', e.reason));
iniciar();
