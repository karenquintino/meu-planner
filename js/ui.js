// Componentes de interface: ícones, avisos, janelas, item de tarefa e formulários.
import * as store from './store.js';
import * as T from './tasks.js';
import * as settings from './settings.js';
import { esc, formatarData, formatarDataCurta, hoje, uid, parseYmd, addDias, DIAS_SEMANA } from './util.js';

// ---------------- Ícones (traço fino, 24x24) ----------------
const P = {
  inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  planner: '<path d="M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M4 17a2 2 0 0 1 2-2h13"/><path d="M9 7h6M9 10.5h4"/>',
  calendario: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><circle cx="8" cy="14" r=".6" fill="currentColor"/><circle cx="12" cy="14" r=".6" fill="currentColor"/><circle cx="16" cy="14" r=".6" fill="currentColor"/>',
  tarefas: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11"/><circle cx="5" cy="18" r="1.2"/>',
  pendencias: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5M12 16v.5"/>',
  anotacoes: '<path d="M14.5 3.5 20.5 9.5 10 20H4v-6L14.5 3.5Z"/><path d="m12.5 5.5 6 6"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7.5V12l3 2"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menu: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  grade: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  filtro: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8L4 5Z"/>',
  sino: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  esq: '<path d="m15 5-7 7 7 7"/>',
  dir: '<path d="m9 5 7 7-7 7"/>',
  cima: '<path d="m6 15 6-6 6 6"/>',
  baixo: '<path d="m6 9 6 6 6-6"/>',
  lixo: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
  copiar: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  editar: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/>',
  repetir: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/>',
  nuvem: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.6 1.5 4 4 0 0 1-.5 7.5H7Z"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  baixar: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
  subir: '<path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M4.5 19.5h15"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  bandeira: '<path d="M5 21V4M5 4h11.5l-2 4 2 4H5"/>',
  alfinete: '<path d="M9 3h6l-1 6 3.5 3.5h-11L10 9 9 3Z"/><path d="M12 12.5V21"/>',
  data: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  flor: '<circle cx="12" cy="12" r="2.2"/><path d="M12 9.8c-1.6-3.6.2-6.3 0-6.3s1.6 2.7 0 6.3ZM12 14.2c1.6 3.6-.2 6.3 0 6.3s-1.6-2.7 0-6.3ZM9.8 12c-3.6 1.6-6.3-.2-6.3 0s2.7-1.6 6.3 0ZM14.2 12c3.6-1.6 6.3.2 6.3 0s-2.7 1.6-6.3 0Z"/>',
  instalar: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7m0 0-3-3m3 3 3-3"/><path d="M10.5 18.5h3"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16.5 14.5 12 10 7.5M14.5 12H4"/>',
};
export function icone(nome, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nome] || ''}</svg>`;
}

// ---------------- Avisos rápidos (toast) ----------------
export function aviso(msg, { tipo = 'info', acao, aoClicar, tempo = 3500 } = {}) {
  const area = document.getElementById('avisos');
  const el = document.createElement('div');
  el.className = `aviso aviso-${tipo}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(msg)}</span>${acao ? `<button class="aviso-acao">${esc(acao)}</button>` : ''}`;
  area.appendChild(el);
  while (area.children.length > 3) area.firstElementChild.remove();
  const fechar = () => { el.classList.add('saindo'); setTimeout(() => el.remove(), 250); };
  if (acao) el.querySelector('button').onclick = () => { aoClicar?.(); fechar(); };
  setTimeout(fechar, tempo);
}

// ---------------- Janela (modal / bottom sheet) ----------------
const pilha = [];
export function abrirModal({ titulo, conteudo, classe = '', aoFechar, rodape = '' }) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `
    <div class="modal ${classe}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="modal-alca"></div>
      <header class="modal-topo"><h2>${esc(titulo)}</h2><button class="btn-icone" data-fechar aria-label="Fechar">${icone('fechar')}</button></header>
      <div class="modal-corpo">${conteudo}</div>
      ${rodape ? `<footer class="modal-rodape">${rodape}</footer>` : ''}
    </div>`;
  document.body.appendChild(fundo);
  document.body.classList.add('com-modal');
  requestAnimationFrame(() => fundo.classList.add('aberto'));
  const item = { fundo, aoFechar };
  pilha.push(item);
  history.pushState({ modal: pilha.length }, '');
  fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('[data-fechar]')) fecharModal(); });
  const primeiro = fundo.querySelector('[autofocus]');
  if (primeiro && matchMedia('(pointer:fine)').matches) setTimeout(() => primeiro.focus(), 60);
  return fundo.querySelector('.modal');
}

function removerTopo() {
  const item = pilha.pop();
  if (!item) return;
  item.fundo.classList.remove('aberto');
  setTimeout(() => item.fundo.remove(), 220);
  if (!pilha.length) document.body.classList.remove('com-modal');
  item.aoFechar?.();
}

/** Fecha a janela do topo (usa o histórico para o botão "voltar" do Android funcionar) */
export function fecharModal() {
  if (!pilha.length) return;
  history.back();
}
window.addEventListener('popstate', () => { if (pilha.length) removerTopo(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pilha.length) fecharModal(); });
export const modalAberto = () => pilha.length > 0;

export function confirmar(mensagem, { titulo = 'Confirmar', ok = 'Confirmar', perigo = false, opcoes } = {}) {
  return new Promise(resolve => {
    let resposta = null;
    const botoes = opcoes
      ? opcoes.map((o, i) => `<button class="btn ${o.perigo ? 'btn-perigo' : i === 0 ? 'btn-primario' : 'btn-suave'}" data-op="${esc(o.valor)}">${esc(o.texto)}</button>`).join('')
      : `<button class="btn btn-suave" data-op="">Cancelar</button><button class="btn ${perigo ? 'btn-perigo' : 'btn-primario'}" data-op="ok">${esc(ok)}</button>`;
    const m = abrirModal({
      titulo, classe: 'modal-pequeno',
      conteudo: `<p class="texto-confirmar">${esc(mensagem)}</p>`,
      rodape: `<div class="botoes-confirmar ${opcoes ? 'vertical' : ''}">${botoes}</div>`,
      aoFechar: () => resolve(resposta),
    });
    m.querySelectorAll('[data-op]').forEach(b => b.onclick = () => {
      const v = b.dataset.op;
      resposta = opcoes ? (v || null) : v === 'ok';
      fecharModal();
    });
  });
}

/** Menu de ações (bottom sheet com opções) */
export function menuAcoes(titulo, acoes) {
  const m = abrirModal({
    titulo, classe: 'modal-pequeno',
    conteudo: `<div class="lista-acoes">${acoes.map((a, i) => `<button class="acao ${a.perigo ? 'perigo' : ''}" data-i="${i}">${icone(a.icone)}<span>${esc(a.texto)}</span></button>`).join('')}</div>`,
  });
  m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const a = acoes[Number(b.dataset.i)];
    fecharModal();
    setTimeout(() => a.fn(), 230);
  });
}

// ---------------- Item de tarefa ----------------
export function chipStatus(s) {
  const st = T.STATUS[s] || T.STATUS.a_fazer;
  return `<span class="chip chip-${s}">${esc(st.nome)}</span>`;
}
export function chipPrioridade(p) {
  if (!p || p === 'normal') return '';
  return `<span class="chip chip-prio-${p}">${esc(T.PRIORIDADES[p].nome)}</span>`;
}

export function itemTarefa(t, { mostrarData = false, reorganizar = false } = {}) {
  const feita = T.concluida(t);
  const atras = T.atrasada(t);
  const cat = T.categoria(t.category);
  const meta = [];
  if (mostrarData && t.date) meta.push(`<span class="meta-data">${icone('data')}${esc(formatarData(t.date))}</span>`);
  if (t.time) meta.push(`<span>${icone('relogio')}${esc(t.time)}</span>`);
  if (cat) meta.push(`<span class="meta-cat"><i style="background:${esc(cat.cor)}"></i>${esc(cat.nome)}</span>`);
  if (t.deadline) meta.push(`<span class="${!feita && t.deadline < hoje() ? 'meta-alerta' : ''}">${icone('bandeira')}Prazo ${esc(formatarDataCurta(t.deadline))}</span>`);
  if (T.momentoLembrete(t)) meta.push(`<span title="Lembrete">${icone('sino')}</span>`);
  if (t.recurrence && t.recurrence !== 'nenhuma') meta.push(`<span title="${esc(T.RECORRENCIAS[t.recurrence])}">${icone('repetir')}</span>`);
  if (t.notes) meta.push(`<span class="meta-obs" title="Tem observações">${icone('anotacoes')}</span>`);
  const chips = [];
  if (!feita && t.status !== 'a_fazer') chips.push(chipStatus(t.status));
  if (!feita) chips.push(chipPrioridade(t.priority));
  if (atras) chips.push('<span class="chip chip-atrasada">Atrasada</span>');
  if (t.transferidaDe && !feita) chips.push(`<span class="chip chip-transferida">De ${esc(formatarDataCurta(t.transferidaDe))}</span>`);

  return `
  <div class="tarefa prio-${esc(t.priority || 'normal')} st-${esc(t.status)} ${feita ? 'feita' : ''} ${atras ? 'atrasada' : ''}" data-id="${esc(t.id)}">
    <label class="check" aria-label="Concluir tarefa">
      <input type="checkbox" data-acao="check" ${feita ? 'checked' : ''}>
      <span class="caixa">${icone('check')}</span>
    </label>
    <button class="tarefa-corpo" data-acao="abrir">
      <span class="tarefa-titulo">${esc(t.title || 'Sem título')}</span>
      ${chips.join('') || meta.length ? `<span class="tarefa-meta">${chips.join('')}${meta.join('')}</span>` : ''}
    </button>
    ${reorganizar ? `<div class="reordenar"><button class="btn-icone mini" data-acao="subir" aria-label="Mover para cima">${icone('cima')}</button><button class="btn-icone mini" data-acao="descer" aria-label="Mover para baixo">${icone('baixo')}</button></div>` : ''}
    <button class="btn-icone mini tarefa-menu" data-acao="menu" aria-label="Mais opções">${icone('menu')}</button>
  </div>`;
}

export function listaTarefas(lista, opts = {}) {
  if (!lista.length) return opts.vazio === false ? '' : `<p class="vazio">${esc(opts.vazio || 'Nenhuma tarefa aqui.')}</p>`;
  return `<div class="lista-tarefas">${lista.map(t => itemTarefa(t, opts)).join('')}</div>`;
}

/** Delegação de eventos dos itens de tarefa (registrada uma vez no app) */
export function ligarEventosTarefas(raiz) {
  raiz.addEventListener('click', e => {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo) return;
    const item = alvo.closest('.tarefa');
    if (!item) return;
    const t = T.porId(item.dataset.id);
    if (!t) return;
    const acao = alvo.dataset.acao;
    if (acao === 'abrir') formularioTarefa(t);
    else if (acao === 'menu') menuTarefa(t);
    else if (acao === 'subir') T.mover(t, -1);
    else if (acao === 'descer') T.mover(t, +1);
  });
  raiz.addEventListener('change', e => {
    if (e.target.matches('input[data-acao="check"]')) {
      const item = e.target.closest('.tarefa');
      const t = T.porId(item.dataset.id);
      if (!t) return;
      const feito = e.target.checked;
      item.classList.toggle('feita', feito);
      if (feito) item.classList.add('animando');
      setTimeout(() => {
        T.alternarConclusao(t, feito);
        if (feito) {
          const msg = t.recurrence && t.recurrence !== 'nenhuma' ? 'Concluída! Próxima ocorrência criada.' : 'Tarefa concluída ✿';
          aviso(msg, { tipo: 'sucesso', acao: 'Desfazer', aoClicar: () => { const a = T.porId(t.id); if (a) T.alternarConclusao(a, false); } });
        }
      }, feito ? 350 : 0);
    }
  });
}

export function menuTarefa(t) {
  menuAcoes(t.title || 'Tarefa', [
    { icone: 'editar', texto: 'Editar', fn: () => formularioTarefa(t) },
    { icone: 'check', texto: T.concluida(t) ? 'Reabrir tarefa' : 'Marcar como concluída', fn: () => T.alternarConclusao(T.porId(t.id)) },
    { icone: 'data', texto: 'Alterar data', fn: () => alterarData(t) },
    { icone: 'copiar', texto: 'Duplicar', fn: () => { T.duplicar(t); aviso('Tarefa duplicada.', { tipo: 'sucesso' }); } },
    { icone: 'cima', texto: 'Mover para cima', fn: () => T.mover(T.porId(t.id), -1) },
    { icone: 'baixo', texto: 'Mover para baixo', fn: () => T.mover(T.porId(t.id), +1) },
    { icone: 'lixo', texto: 'Excluir', perigo: true, fn: () => excluirTarefa(t) },
  ]);
}

export async function excluirTarefa(t) {
  const ok = await confirmar(`Excluir a tarefa "${t.title}"? Você poderá desfazer logo em seguida.`, { titulo: 'Excluir tarefa', ok: 'Excluir', perigo: true });
  if (!ok) return;
  const copia = structuredClone(T.porId(t.id) || t);
  T.excluir(t.id);
  aviso('Tarefa excluída.', { acao: 'Desfazer', tempo: 6000, aoClicar: () => { delete copia._dirty; store.save('tasks', copia); } });
}

function alterarData(t) {
  const m = abrirModal({
    titulo: 'Alterar data', classe: 'modal-pequeno',
    conteudo: `
      <div class="campo"><label for="nd">Nova data</label><input type="date" id="nd" value="${esc(t.date || hoje())}"></div>
      <div class="atalhos-data">
        <button class="chip-btn" data-d="0">Hoje</button><button class="chip-btn" data-d="1">Amanhã</button>
        <button class="chip-btn" data-d="7">Daqui a 1 semana</button><button class="chip-btn" data-d="">Sem data</button>
      </div>`,
    rodape: `<button class="btn btn-primario largo" id="salvarData">Salvar</button>`,
  });
  const inp = m.querySelector('#nd');
  m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
    if (b.dataset.d === '') inp.value = '';
    else inp.value = addDias(hoje(), Number(b.dataset.d));
  });
  m.querySelector('#salvarData').onclick = () => {
    const atual = T.porId(t.id);
    T.salvar({ ...atual, date: inp.value, transferidaDe: null });
    fecharModal();
    aviso(inp.value ? `Movida para ${formatarData(inp.value)}.` : 'Tarefa agora está sem data.', { tipo: 'sucesso' });
  };
}

// ---------------- Formulário de tarefa ----------------
function opcoes(obj, sel) {
  return Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(typeof v === 'string' ? v : v.nome)}</option>`).join('');
}

export function formularioTarefa(existente, padrao = {}) {
  const editando = !!existente;
  const t = editando ? structuredClone(existente) : T.novaTarefa(padrao);
  t.reminder = t.reminder || { on: false, date: '', time: '', antecedencia: 0 };
  const cats = T.categorias();

  const m = abrirModal({
    titulo: editando ? 'Editar tarefa' : 'Nova tarefa',
    classe: 'modal-form',
    conteudo: `
    <form id="formTarefa" novalidate>
      <div class="campo"><label for="f-titulo">Nome da tarefa *</label>
        <input id="f-titulo" name="title" required maxlength="200" value="${esc(t.title)}" placeholder="Ex.: Enviar relatório" autofocus autocomplete="off"></div>

      <div class="campo"><label for="f-notas">Descrição / observações</label>
        <textarea id="f-notas" name="notes" rows="3" placeholder="Detalhes, links, observações…">${esc(t.notes)}</textarea></div>

      <div class="linha-2">
        <div class="campo"><label for="f-data">Data</label><input type="date" id="f-data" name="date" value="${esc(t.date)}"></div>
        <div class="campo"><label for="f-hora">Horário <small>(opcional)</small></label><input type="time" id="f-hora" name="time" value="${esc(t.time)}"></div>
      </div>

      <div class="campo"><span class="rotulo">Prioridade</span>
        <div class="seletor-prio" role="radiogroup">
          ${Object.entries(T.PRIORIDADES).map(([k, v]) => `<label class="prio-op prio-${k}"><input type="radio" name="priority" value="${k}" ${t.priority === k ? 'checked' : ''}><span>${esc(v.nome)}</span></label>`).join('')}
        </div></div>

      <div class="linha-2">
        <div class="campo"><label for="f-status">Status</label><select id="f-status" name="status">${opcoes(T.STATUS, t.status)}</select></div>
        <div class="campo"><label for="f-cat">Categoria</label>
          <select id="f-cat" name="category"><option value="">Sem categoria</option>${cats.map(c => `<option value="${esc(c.id)}" ${c.id === t.category ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}<option value="__nova">+ Nova categoria…</option></select></div>
      </div>

      <div class="linha-2">
        <div class="campo"><label for="f-prazo">Prazo para conclusão</label><input type="date" id="f-prazo" name="deadline" value="${esc(t.deadline)}"></div>
        <div class="campo"><label for="f-rec">Repetir</label><select id="f-rec" name="recurrence">${opcoes(T.RECORRENCIAS, t.recurrence || 'nenhuma')}</select></div>
      </div>

      <fieldset class="bloco-lembrete">
        <label class="interruptor"><input type="checkbox" id="f-lemb" ${t.reminder.on ? 'checked' : ''}><span class="trilho"></span><span>${icone('sino')} Lembrete</span></label>
        <div class="lembrete-campos" ${t.reminder.on ? '' : 'hidden'}>
          <div class="linha-2">
            <div class="campo"><label for="f-ldata">Data do lembrete</label><input type="date" id="f-ldata" value="${esc(t.reminder.date)}"><small class="dica">Vazio = data da tarefa</small></div>
            <div class="campo"><label for="f-lhora">Horário</label><input type="time" id="f-lhora" value="${esc(t.reminder.time)}"><small class="dica">Vazio = horário da tarefa</small></div>
          </div>
          <div class="campo"><label for="f-lant">Antecedência do aviso</label><select id="f-lant">${opcoes(T.ANTECEDENCIAS, t.reminder.antecedencia ?? 0)}</select></div>
          <p class="dica" id="previaLembrete"></p>
        </div>
      </fieldset>
      <p class="erro-form" id="erroForm" hidden></p>
    </form>`,
    rodape: `
      ${editando ? `<button class="btn-icone" id="btExcluir" title="Excluir" aria-label="Excluir">${icone('lixo')}</button><button class="btn-icone" id="btDuplicar" title="Duplicar" aria-label="Duplicar">${icone('copiar')}</button>` : ''}
      <button class="btn btn-primario largo" id="btSalvar" type="submit" form="formTarefa">${editando ? 'Salvar alterações' : 'Adicionar tarefa'}</button>`,
  });

  const f = m.querySelector('#formTarefa');
  const lemb = m.querySelector('#f-lemb');
  const camposL = m.querySelector('.lembrete-campos');
  const previa = m.querySelector('#previaLembrete');

  function lerLembrete() {
    return { on: lemb.checked, date: m.querySelector('#f-ldata').value, time: m.querySelector('#f-lhora').value, antecedencia: Number(m.querySelector('#f-lant').value) };
  }
  function atualizarPrevia() {
    const tmp = { ...t, date: f.date.value, time: f.time.value, status: f.status.value, reminder: lerLembrete() };
    const q = T.momentoLembrete(tmp);
    if (!lemb.checked) return;
    if (!q) { previa.textContent = 'Defina uma data para a tarefa ou para o lembrete.'; return; }
    const d = new Date(q);
    const p = n => String(n).padStart(2, '0');
    previa.innerHTML = `Aviso em <strong>${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} às ${p(d.getHours())}:${p(d.getMinutes())}</strong>` + (q < Date.now() ? ' — <span class="meta-alerta">já passou</span>' : '');
  }
  lemb.onchange = async () => {
    camposL.hidden = !lemb.checked;
    if (lemb.checked) {
      if (!m.querySelector('#f-lhora').value && !f.time.value) m.querySelector('#f-lhora').value = settings.get('horaPadrao');
      if (!t.reminder.on && !editando) m.querySelector('#f-lant').value = String(settings.get('antecedenciaPadrao'));
      if ('Notification' in window && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch {}
      }
      if ('Notification' in window && Notification.permission === 'denied') aviso('As notificações estão bloqueadas neste navegador. Libere em Configurações.', { tipo: 'erro', tempo: 6000 });
    }
    atualizarPrevia();
  };
  f.addEventListener('input', atualizarPrevia);
  f.addEventListener('change', atualizarPrevia);
  atualizarPrevia();

  f.category.onchange = () => {
    if (f.category.value !== '__nova') return;
    const nome = prompt('Nome da nova categoria:');
    if (nome && nome.trim()) {
      const c = store.save('categories', { id: uid(), nome: nome.trim(), cor: '#D9C2F0', order: T.categorias().length });
      const op = document.createElement('option'); op.value = c.id; op.textContent = c.nome;
      f.category.insertBefore(op, f.category.lastElementChild);
      f.category.value = c.id;
    } else f.category.value = t.category || '';
  };

  f.onsubmit = e => {
    e.preventDefault();
    const titulo = f.title.value.trim();
    const erro = m.querySelector('#erroForm');
    if (!titulo) { erro.textContent = 'Dê um nome para a tarefa.'; erro.hidden = false; f.title.focus(); return; }
    if (lemb.checked && !f.date.value && !m.querySelector('#f-ldata').value) { erro.textContent = 'Para o lembrete, informe a data da tarefa ou a data do lembrete.'; erro.hidden = false; return; }
    const atual = editando ? (T.porId(t.id) || t) : t;
    const novo = {
      ...atual,
      title: titulo,
      notes: f.notes.value.trim(),
      date: f.date.value,
      time: f.time.value,
      priority: f.priority.value || 'normal',
      category: f.category.value === '__nova' ? '' : f.category.value,
      deadline: f.deadline.value,
      recurrence: f.recurrence.value,
      reminder: lerLembrete(),
    };
    const novoStatus = f.status.value;
    if (editando && novoStatus !== atual.status && (novoStatus === 'concluida' || T.concluida(atual))) {
      T.salvar({ ...novo, status: atual.status });
      T.alternarConclusao(T.porId(t.id), novoStatus === 'concluida');
      if (novoStatus !== 'concluida') T.salvar({ ...T.porId(t.id), status: novoStatus });
    } else {
      novo.status = novoStatus;
      if (novoStatus === 'concluida' && !novo.completedAt) novo.completedAt = new Date().toISOString();
      if (atual.date !== novo.date) novo.transferidaDe = null;
      T.salvar(novo);
    }
    fecharModal();
    aviso(editando ? 'Alterações salvas.' : 'Tarefa adicionada ✿', { tipo: 'sucesso' });
  };

  if (editando) {
    m.querySelector('#btExcluir').onclick = () => { fecharModal(); setTimeout(() => excluirTarefa(t), 240); };
    m.querySelector('#btDuplicar').onclick = () => { T.duplicar(T.porId(t.id) || t); fecharModal(); aviso('Tarefa duplicada.', { tipo: 'sucesso' }); };
  }
}

// ---------------- Dias personalizados ----------------
export function diaDe(data) {
  return store.all('days').find(d => d.date === data) || null;
}

export function formularioDia(data, existente = diaDe(data)) {
  const d = existente || { id: uid(), date: data || hoje(), label: '', note: '' };
  const original = d.date;
  const m = abrirModal({
    titulo: existente ? 'Editar dia' : 'Adicionar data',
    classe: 'modal-pequeno',
    conteudo: `
      <form id="formDia">
        <div class="campo"><label for="d-data">Data</label><input type="date" id="d-data" required value="${esc(d.date)}"></div>
        <div class="campo"><label for="d-rot">Título do dia <small>(opcional)</small></label><input id="d-rot" maxlength="80" value="${esc(d.label)}" placeholder="Ex.: Viagem a trabalho, Fechamento do mês"></div>
        <div class="campo"><label for="d-obs">Observações do dia</label><textarea id="d-obs" rows="3" placeholder="Anotações para este dia">${esc(d.note)}</textarea></div>
        ${existente ? '<p class="dica">Se mudar a data, as tarefas deste dia também serão movidas.</p>' : ''}
      </form>`,
    rodape: `<button class="btn btn-primario largo" type="submit" form="formDia">Salvar</button>`,
  });
  m.querySelector('#formDia').onsubmit = e => {
    e.preventDefault();
    const nova = m.querySelector('#d-data').value;
    if (!nova) return;
    const outro = diaDe(nova);
    const rec = { ...d, date: nova, label: m.querySelector('#d-rot').value.trim(), note: m.querySelector('#d-obs').value.trim() };
    if (outro && outro.id !== d.id) { // já existe registro para a data: mescla
      rec.id = outro.id;
      rec.label = rec.label || outro.label;
      rec.note = [outro.note, rec.note].filter(Boolean).join('\n');
      if (existente) store.remove('days', d.id);
    }
    store.save('days', rec);
    if (existente && original !== nova) {
      const mov = T.doDia(original);
      store.saveMany('tasks', mov.map(t => ({ ...t, date: nova })));
      if (mov.length) aviso(`${mov.length} tarefa(s) movida(s) junto com o dia.`);
    }
    fecharModal();
    aviso('Dia salvo.', { tipo: 'sucesso' });
  };
}

export async function excluirDia(data) {
  const dia = diaDe(data);
  const tarefas = T.doDia(data);
  if (!dia && !tarefas.length) return;
  const nome = `${DIAS_SEMANA[parseYmd(data).getDay()]}, ${formatarData(data, { sempreCompleta: true })}`;
  let escolha;
  if (tarefas.length) {
    const ops = [];
    if (dia) ops.push({ texto: 'Remover só o título/observações do dia', valor: 'dia' });
    ops.push({ texto: `Excluir o dia e as ${tarefas.length} tarefa(s)`, valor: 'tudo', perigo: true });
    ops.push({ texto: 'Cancelar', valor: '' });
    escolha = await confirmar(`O que deseja excluir em ${nome}?`, { titulo: 'Excluir dia', opcoes: ops });
  } else {
    escolha = (await confirmar(`Excluir o dia ${nome}?`, { titulo: 'Excluir dia', ok: 'Excluir', perigo: true })) ? 'dia' : null;
  }
  if (!escolha) return;
  const backupDia = dia && structuredClone(dia);
  const backupTarefas = escolha === 'tudo' ? structuredClone(tarefas) : [];
  if (dia) store.remove('days', dia.id);
  if (escolha === 'tudo') tarefas.forEach(t => store.remove('tasks', t.id));
  aviso('Dia excluído.', {
    acao: 'Desfazer', tempo: 6000, aoClicar: () => {
      if (backupDia) { delete backupDia._dirty; store.save('days', backupDia); }
      backupTarefas.forEach(t => { delete t._dirty; store.save('tasks', t, { silencioso: true }); });
      store.emitirEvento({ tipo: 'mudanca', origem: 'local' });
    },
  });
}

// ---------------- Anotações ----------------
export function formularioNota(existente) {
  const n = existente ? structuredClone(existente) : { id: uid(), title: '', body: '', important: false };
  const m = abrirModal({
    titulo: existente ? 'Editar anotação' : 'Nova anotação',
    classe: 'modal-form',
    conteudo: `
      <form id="formNota">
        <div class="campo"><label for="n-tit">Título</label><input id="n-tit" maxlength="120" value="${esc(n.title)}" placeholder="Opcional" autofocus></div>
        <div class="campo"><label for="n-txt">Anotação</label><textarea id="n-txt" rows="8" placeholder="Escreva aqui…">${esc(n.body)}</textarea></div>
        <label class="interruptor"><input type="checkbox" id="n-imp" ${n.important ? 'checked' : ''}><span class="trilho"></span><span>${icone('alfinete')} Observação importante (fica fixada no topo)</span></label>
      </form>`,
    rodape: `${existente ? `<button class="btn-icone" id="nExcluir" aria-label="Excluir">${icone('lixo')}</button>` : ''}<button class="btn btn-primario largo" type="submit" form="formNota">Salvar</button>`,
  });
  m.querySelector('#formNota').onsubmit = e => {
    e.preventDefault();
    const title = m.querySelector('#n-tit').value.trim();
    const body = m.querySelector('#n-txt').value.trim();
    if (!title && !body) { aviso('Escreva algo antes de salvar.'); return; }
    store.save('notes', { ...(existente ? store.get('notes', n.id) || n : n), title, body, important: m.querySelector('#n-imp').checked });
    fecharModal();
    aviso('Anotação salva.', { tipo: 'sucesso' });
  };
  if (existente) m.querySelector('#nExcluir').onclick = async () => {
    fecharModal();
    setTimeout(async () => {
      if (await confirmar('Excluir esta anotação?', { titulo: 'Excluir anotação', ok: 'Excluir', perigo: true })) {
        const copia = structuredClone(store.get('notes', n.id));
        store.remove('notes', n.id);
        aviso('Anotação excluída.', { acao: 'Desfazer', tempo: 6000, aoClicar: () => { delete copia._dirty; store.save('notes', copia); } });
      }
    }, 240);
  };
}
