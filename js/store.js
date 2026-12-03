// Armazenamento local (offline-first) com marcação de alterações para sincronizar.
// Cada registro tem: id, updatedAt (ms), deleted (lixeira lógica) e _dirty (pendente de envio).

const CHAVE = 'meu-planner:dados:v1';
const CHAVE_META = 'meu-planner:meta:v1';
export const TIPOS = ['tasks', 'notes', 'days', 'categories'];

const listeners = new Set();
let db = carregar();
let meta = carregarMeta();

function vazio() {
  return { tasks: {}, notes: {}, days: {}, categories: {} };
}

function carregar() {
  try {
    const raw = localStorage.getItem(CHAVE);
    if (!raw) return vazio();
    const d = JSON.parse(raw);
    for (const t of TIPOS) d[t] = d[t] || {};
    return d;
  } catch (e) {
    console.error('Falha ao ler dados locais', e);
    // guarda o conteúdo corrompido para não perder nada
    try { localStorage.setItem(CHAVE + ':corrompido:' + Date.now(), localStorage.getItem(CHAVE)); } catch {}
    return vazio();
  }
}

function carregarMeta() {
  try { return JSON.parse(localStorage.getItem(CHAVE_META)) || {}; } catch { return {}; }
}

let salvarAgendado = false;
function persistir() {
  // agrupa várias alterações seguidas em uma única gravação
  if (salvarAgendado) return;
  salvarAgendado = true;
  queueMicrotask(() => {
    salvarAgendado = false;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(db));
    } catch (e) {
      console.error(e);
      emitir({ tipo: 'erro', mensagem: 'Não foi possível salvar no dispositivo (armazenamento cheio?). Exporte um backup.' });
    }
  });
}

export function getMeta(k) { return meta[k]; }
export function setMeta(k, v) {
  meta[k] = v;
  try { localStorage.setItem(CHAVE_META, JSON.stringify(meta)); } catch {}
}

export function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emitir(ev) { for (const fn of listeners) { try { fn(ev); } catch (e) { console.error(e); } } }

export function all(tipo) {
  return Object.values(db[tipo]).filter(r => !r.deleted);
}
export function get(tipo, id) {
  const r = db[tipo][id];
  return r && !r.deleted ? r : null;
}

export function save(tipo, rec, { silencioso = false, padrao = false } = {}) {
  const agora = Date.now();
  // registros "padrão" (ex.: categorias iniciais) nascem antigos e não são enviados,
  // para nunca sobrescrever o que já foi personalizado em outro aparelho
  const novo = padrao
    ? { ...rec, updatedAt: 1, createdAt: 1, _dirty: false }
    : { ...rec, updatedAt: Math.max(agora, (db[tipo][rec.id]?.updatedAt || 0) + 1), _dirty: true };
  if (!novo.createdAt) novo.createdAt = agora;
  db[tipo][rec.id] = novo;
  persistir();
  if (!silencioso) emitir({ tipo: 'mudanca', colecao: tipo, id: rec.id, origem: 'local' });
  return novo;
}

export function saveMany(tipo, recs) {
  for (const r of recs) save(tipo, r, { silencioso: true });
  emitir({ tipo: 'mudanca', colecao: tipo, origem: 'local' });
}

export function remove(tipo, id) {
  const r = db[tipo][id];
  if (!r) return;
  db[tipo][id] = { id, deleted: true, updatedAt: Date.now(), createdAt: r.createdAt, _dirty: true };
  persistir();
  emitir({ tipo: 'mudanca', colecao: tipo, id, origem: 'local' });
}

/** Registros alterados localmente e ainda não enviados */
export function pendentesEnvio() {
  const out = [];
  for (const t of TIPOS) for (const r of Object.values(db[t])) if (r._dirty) out.push({ tipo: t, rec: r });
  return out;
}

export function marcarEnviado(tipo, id, updatedAt) {
  const r = db[tipo][id];
  if (r && r.updatedAt === updatedAt) { r._dirty = false; persistir(); }
}

/** Aplica um registro vindo do servidor (última alteração vence) */
export function aplicarRemoto(tipo, rec) {
  if (!TIPOS.includes(tipo)) return false;
  const local = db[tipo][rec.id];
  if (local && local._dirty && local.updatedAt > rec.updatedAt) return false;
  if (local && !local._dirty && local.updatedAt >= rec.updatedAt) return false;
  db[tipo][rec.id] = { ...rec, _dirty: false };
  persistir();
  return true;
}

export function notificarRemoto() { emitir({ tipo: 'mudanca', origem: 'remoto' }); }

/** Exporta todos os dados (inclusive itens excluídos, para restauração fiel) */
export function exportar() {
  const limpo = vazio();
  for (const t of TIPOS) for (const [id, r] of Object.entries(db[t])) {
    const { _dirty, ...resto } = r;
    limpo[t][id] = resto;
  }
  return { app: 'meu-planner', versao: 1, exportadoEm: new Date().toISOString(), dados: limpo };
}

/** Importa um backup. modo 'mesclar' mantém o mais recente; 'substituir' troca tudo. */
export function importar(backup, modo = 'mesclar') {
  if (!backup || backup.app !== 'meu-planner' || !backup.dados) throw new Error('Arquivo de backup inválido.');
  let n = 0;
  if (modo === 'substituir') {
    // marca tudo o que existe como excluído (para propagar na sincronização)
    for (const t of TIPOS) for (const id of Object.keys(db[t])) {
      if (!backup.dados[t]?.[id]) { db[t][id] = { id, deleted: true, updatedAt: Date.now(), _dirty: true }; }
    }
  }
  for (const t of TIPOS) {
    for (const r of Object.values(backup.dados[t] || {})) {
      if (!r || !r.id) continue;
      const local = db[t][r.id];
      if (modo === 'substituir' || !local || (r.updatedAt || 0) > (local.updatedAt || 0)) {
        db[t][r.id] = { ...r, updatedAt: modo === 'substituir' ? Date.now() : (r.updatedAt || Date.now()), _dirty: true };
        n++;
      }
    }
  }
  persistir();
  emitir({ tipo: 'mudanca', origem: 'importacao' });
  return n;
}

export function apagarTudoLocal() {
  db = vazio();
  meta = {};
  localStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE_META);
  emitir({ tipo: 'mudanca', origem: 'local' });
}

export function emitirEvento(ev) { emitir(ev); }
