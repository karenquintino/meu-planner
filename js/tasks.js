// Regras de negócio das tarefas: criação, conclusão, recorrência, atrasos, lembretes.
import * as store from './store.js';
import { uid, hoje, addDias, addMeses, parseYmd, normalizar } from './util.js';

export const STATUS = {
  a_fazer: { nome: 'A fazer', cor: 'lilas' },
  em_andamento: { nome: 'Em andamento', cor: 'lavanda' },
  pendente: { nome: 'Pendente', cor: 'pendente' },
  urgente: { nome: 'Urgente', cor: 'urgente' },
  importante: { nome: 'Importante', cor: 'alta' },
  concluida: { nome: 'Concluída', cor: 'concluida' },
};

export const PRIORIDADES = {
  urgente: { nome: 'Urgente', peso: 4 },
  alta: { nome: 'Alta prioridade', peso: 3 },
  atencao: { nome: 'Atenção', peso: 2 },
  normal: { nome: 'Normal', peso: 1 },
};

export const RECORRENCIAS = {
  nenhuma: 'Não repetir',
  diaria: 'Todos os dias',
  dias_uteis: 'Dias úteis (seg. a sex.)',
  semanal: 'Toda semana',
  quinzenal: 'A cada 15 dias',
  mensal: 'Todo mês',
};

export const ANTECEDENCIAS = {
  0: 'No horário',
  5: '5 minutos antes',
  15: '15 minutos antes',
  30: '30 minutos antes',
  60: '1 hora antes',
  120: '2 horas antes',
  1440: '1 dia antes',
  2880: '2 dias antes',
  10080: '1 semana antes',
};

export const CATEGORIAS_PADRAO = [
  { nome: 'Reuniões', cor: '#C9A7E8' },
  { nome: 'Projetos', cor: '#F2A7C3' },
  { nome: 'Administrativo', cor: '#B8C4F0' },
  { nome: 'Clientes', cor: '#F5C9A9' },
  { nome: 'Pessoal', cor: '#A8D8C0' },
];

export function garantirCategoriasPadrao() {
  if (store.getMeta('categoriasCriadas')) return;
  if (store.all('categories').length === 0) {
    // ids fixos: evita categorias duplicadas quando dois aparelhos sincronizam
    CATEGORIAS_PADRAO.forEach((c, i) => store.save('categories', { id: 'cat-padrao-' + i, ...c, order: i }, { silencioso: true, padrao: true }));
  }
  store.setMeta('categoriasCriadas', true);
}

export function categorias() {
  return store.all('categories').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.nome.localeCompare(b.nome));
}
export function categoria(id) { return id ? store.get('categories', id) : null; }

export function novaTarefa(parcial = {}) {
  return {
    id: uid(),
    title: '',
    notes: '',
    date: hoje(),
    time: '',
    category: '',
    deadline: '',
    priority: 'normal',
    status: 'a_fazer',
    reminder: { on: false, date: '', time: '', antecedencia: 0 },
    recurrence: 'nenhuma',
    order: Date.now(),
    ...parcial,
  };
}

export function todas() { return store.all('tasks'); }
export function porId(id) { return store.get('tasks', id); }

export const concluida = t => t.status === 'concluida';

export function atrasada(t, ref = hoje()) {
  if (concluida(t)) return false;
  return (t.date && t.date < ref) || (t.deadline && t.deadline < ref);
}

/** Ordena: data, ordem manual, horário */
export function ordenar(lista) {
  return lista.sort((a, b) =>
    (a.date || '9999').localeCompare(b.date || '9999') ||
    (a.order ?? 0) - (b.order ?? 0) ||
    (a.time || '99').localeCompare(b.time || '99'));
}

export function doDia(data) {
  return todas().filter(t => t.date === data).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.time || '99').localeCompare(b.time || '99'));
}

export function salvar(t) {
  return store.save('tasks', t);
}

export function excluir(id) {
  store.remove('tasks', id);
}

export function duplicar(t) {
  const copia = { ...structuredClone(t), id: uid(), title: t.title + ' (cópia)', status: concluida(t) ? 'a_fazer' : t.status, completedAt: null, prevStatus: null, spawnedId: null, createdAt: null, order: (t.order ?? 0) + 0.5, transferidaDe: null };
  delete copia._dirty; delete copia.updatedAt;
  return store.save('tasks', copia);
}

function proximaData(data, rec) {
  switch (rec) {
    case 'diaria': return addDias(data, 1);
    case 'semanal': return addDias(data, 7);
    case 'quinzenal': return addDias(data, 14);
    case 'mensal': return addMeses(data, 1);
    case 'dias_uteis': {
      let d = addDias(data, 1);
      while ([0, 6].includes(parseYmd(d).getDay())) d = addDias(d, 1);
      return d;
    }
    default: return null;
  }
}

/** Marca/desmarca como concluída. Em tarefas recorrentes, cria a próxima ocorrência. */
export function alternarConclusao(t, feito = !concluida(t)) {
  if (feito) {
    const atual = { ...t, prevStatus: concluida(t) ? t.prevStatus : t.status, status: 'concluida', completedAt: new Date().toISOString() };
    if (t.recurrence && t.recurrence !== 'nenhuma' && !t.spawnedId) {
      const base = t.date || hoje();
      const nova = proximaData(base, t.recurrence);
      const diff = Math.round((parseYmd(nova) - parseYmd(base)) / 86400000);
      const prox = novaTarefa({
        ...structuredClone(t),
        id: uid(), date: nova, status: ['urgente', 'importante'].includes(t.status) ? t.status : 'a_fazer',
        completedAt: null, prevStatus: null, spawnedId: null, createdAt: null, transferidaDe: null,
        deadline: t.deadline ? addDias(t.deadline, diff) : '',
        reminder: t.reminder ? { ...t.reminder, date: t.reminder.date ? addDias(t.reminder.date, diff) : '' } : undefined,
      });
      delete prox.updatedAt; delete prox._dirty;
      store.save('tasks', prox);
      atual.spawnedId = prox.id;
    }
    return store.save('tasks', atual);
  } else {
    const atual = { ...t, status: t.prevStatus && t.prevStatus !== 'concluida' ? t.prevStatus : 'a_fazer', completedAt: null };
    // se a próxima ocorrência ainda não foi mexida, remove para não duplicar
    if (t.spawnedId) {
      const prox = porId(t.spawnedId);
      if (prox && !concluida(prox) && (prox.updatedAt - (prox.createdAt || 0)) < 2000) store.remove('tasks', prox.id);
      atual.spawnedId = null;
    }
    return store.save('tasks', atual);
  }
}

/** Momento (ms) em que o lembrete deve tocar, ou null */
export function momentoLembrete(t) {
  const r = t.reminder;
  if (!r || !r.on || concluida(t)) return null;
  const data = r.date || t.date;
  if (!data) return null;
  const hora = r.time || t.time || '09:00';
  const [h, m] = hora.split(':').map(Number);
  const d = parseYmd(data);
  d.setHours(h, m, 0, 0);
  return d.getTime() - (Number(r.antecedencia) || 0) * 60000;
}

/** Move tarefas não concluídas de dias anteriores para hoje (opção nas configurações) */
export function transferirPendencias() {
  const h = hoje();
  const mover = todas().filter(t => !concluida(t) && t.date && t.date < h);
  for (const t of mover) {
    store.save('tasks', { ...t, transferidaDe: t.transferidaDe || t.date, date: h }, { silencioso: true });
  }
  if (mover.length) store.emitirEvento({ tipo: 'mudanca', colecao: 'tasks', origem: 'local' });
  return mover.length;
}

/** Filtro genérico usado pela tela de tarefas e pelos atalhos do painel */
export function filtrar(lista, f = {}) {
  const h = hoje();
  const q = normalizar(f.busca || '');
  return lista.filter(t => {
    if (q && !normalizar(`${t.title} ${t.notes} ${categoria(t.category)?.nome || ''}`).includes(q)) return false;
    if (f.mes && !(t.date || '').startsWith(f.mes)) return false;
    if (f.data && t.date !== f.data) return false;
    if (f.de && (!t.date || t.date < f.de)) return false;
    if (f.ate && (!t.date || t.date > f.ate)) return false;
    if (f.prioridade && t.priority !== f.prioridade) return false;
    if (f.categoria && t.category !== f.categoria) return false;
    if (f.status) {
      if (f.status === 'abertas') { if (concluida(t)) return false; }
      else if (f.status === 'atrasadas') { if (!atrasada(t, h)) return false; }
      else if (f.status === 'recorrentes') { if (!t.recurrence || t.recurrence === 'nenhuma' || concluida(t)) return false; }
      else if (f.status === 'urgentes') { if (concluida(t) || !(t.status === 'urgente' || t.priority === 'urgente')) return false; }
      else if (f.status === 'pendentes') { if (concluida(t) || !(t.status === 'pendente' || atrasada(t, h))) return false; }
      else if (f.status === 'comlembrete') { if (!momentoLembrete(t)) return false; }
      else if (t.status !== f.status) return false;
    }
    return true;
  });
}

export function estatisticas(ref = hoje()) {
  const lista = todas();
  const mes = ref.slice(0, 7);
  const doMes = lista.filter(t => (t.date || '').startsWith(mes));
  const concluidasMes = doMes.filter(concluida).length;
  return {
    hoje: lista.filter(t => t.date === ref),
    hojeAbertas: lista.filter(t => t.date === ref && !concluida(t)).length,
    concluidasMes,
    concluidasTotal: lista.filter(concluida).length,
    pendentes: lista.filter(t => !concluida(t) && (t.status === 'pendente' || atrasada(t, ref))).length,
    urgentes: lista.filter(t => !concluida(t) && (t.status === 'urgente' || t.priority === 'urgente')).length,
    atrasadas: lista.filter(t => atrasada(t, ref)).length,
    totalMes: doMes.length,
    percentualMes: doMes.length ? Math.round((concluidasMes / doMes.length) * 100) : 0,
    proximos: ordenar(lista.filter(t => !concluida(t) && t.date && t.date > ref && t.date <= addDias(ref, 14))).slice(0, 8),
    porStatus: Object.keys(STATUS).map(s => ({ s, n: doMes.filter(t => t.status === s).length })),
    transferidas: lista.filter(t => t.date === ref && t.transferidaDe && !concluida(t)),
  };
}

/** Reordena uma tarefa dentro do mesmo dia (dir: -1 sobe, +1 desce) */
export function mover(t, dir) {
  const irmas = t.date ? doDia(t.date) : ordenar(todas().filter(x => !x.date));
  // normaliza a ordem para inteiros sequenciais
  const i = irmas.findIndex(x => x.id === t.id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= irmas.length) return false;
  [irmas[i], irmas[j]] = [irmas[j], irmas[i]];
  irmas.forEach((x, k) => { if (x.order !== k) store.save('tasks', { ...x, order: k }, { silencioso: true }); });
  store.emitirEvento({ tipo: 'mudanca', colecao: 'tasks', origem: 'local' });
  return true;
}
