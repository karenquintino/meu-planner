// Sincronização entre dispositivos via Supabase (opcional).
// Estratégia: os dados ficam sempre salvos no aparelho; quando há conta conectada,
// as alterações são enviadas e as de outros aparelhos são baixadas (vence a mais recente).
import * as store from './store.js';
import * as settings from './settings.js';
import { momentoLembrete } from './tasks.js';

const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const TABELA = 'planner_items';

let client = null;
let usuario = null;
let sincronizando = false;
let repetir = false;
let canal = null;
let estado = { conectado: false, configurado: false, ultima: null, erro: null, ocupado: false, email: null };
const ouvintes = new Set();

export function onStatus(fn) { ouvintes.add(fn); fn(estado); return () => ouvintes.delete(fn); }
function atualizar(p) { estado = { ...estado, ...p }; ouvintes.forEach(f => { try { f(estado); } catch {} }); }
export const status = () => estado;
export const cliente = () => client;
export const usuarioAtual = () => usuario;

export async function iniciar() {
  const cfg = settings.supabase();
  atualizar({ configurado: !!cfg, ultima: store.getMeta('ultimaSync') || null });
  if (!cfg) return;
  try {
    const { createClient } = await import(SUPABASE_CDN);
    client = createClient(cfg.url, cfg.key, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'meu-planner-auth' },
    });
    const { data } = await client.auth.getSession();
    definirUsuario(data.session?.user || null);
    client.auth.onAuthStateChange((_ev, session) => definirUsuario(session?.user || null));
  } catch (e) {
    console.error(e);
    atualizar({ erro: navigator.onLine ? 'Não foi possível carregar a biblioteca do Supabase.' : 'Sem internet — usando dados do aparelho.' });
  }
}

function definirUsuario(u) {
  const mudou = (u?.id || null) !== (usuario?.id || null);
  usuario = u;
  atualizar({ conectado: !!u, email: u?.email || null, erro: null });
  if (mudou) {
    if (u) {
      // conta diferente da última usada neste aparelho: baixa tudo de novo
      if (store.getMeta('ultimoUsuario') !== u.id) { store.setMeta('ultimaPuxada', null); store.setMeta('ultimoUsuario', u.id); }
      assinarTempoReal();
      sincronizar();
    } else if (canal) { client.removeChannel(canal); canal = null; }
  }
}

export async function entrar(email, senha) {
  if (!client) throw new Error('Supabase não configurado.');
  const { error } = await client.auth.signInWithPassword({ email, password: senha });
  if (error) throw traduzir(error);
}

export async function cadastrar(email, senha) {
  if (!client) throw new Error('Supabase não configurado.');
  const { data, error } = await client.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw traduzir(error);
  return { precisaConfirmar: !data.session };
}

export async function recuperarSenha(email) {
  if (!client) throw new Error('Supabase não configurado.');
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw traduzir(error);
}

export async function sair() {
  if (client) await client.auth.signOut();
}

function traduzir(e) {
  const m = e.message || String(e);
  const mapa = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail pelo link enviado antes de entrar.',
    'User already registered': 'Este e-mail já tem cadastro. Use "Entrar".',
    'Password should be at least 6 characters': 'A senha precisa ter pelo menos 6 caracteres.',
  };
  for (const [k, v] of Object.entries(mapa)) if (m.includes(k)) return new Error(v);
  return new Error(m);
}

function paraLinha(tipo, rec) {
  const { _dirty, ...dados } = rec;
  if (tipo === 'tasks' && !rec.deleted) dados.fireAt = momentoLembrete(rec);
  return { user_id: usuario.id, id: rec.id, kind: tipo, data: dados, deleted: !!rec.deleted, client_updated_at: rec.updatedAt };
}

/** Envia alterações locais e baixa as remotas. Seguro chamar várias vezes. */
export async function sincronizar() {
  if (!client || !usuario) return;
  if (!navigator.onLine) { atualizar({ erro: 'Sem internet — as alterações serão enviadas quando a conexão voltar.' }); return; }
  if (sincronizando) { repetir = true; return; }
  sincronizando = true;
  atualizar({ ocupado: true });
  try {
    // 1) envio
    const pend = store.pendentesEnvio();
    for (let i = 0; i < pend.length; i += 200) {
      const lote = pend.slice(i, i + 200);
      const { error } = await client.from(TABELA).upsert(lote.map(p => paraLinha(p.tipo, p.rec)), { onConflict: 'user_id,kind,id' });
      if (error) throw error;
      lote.forEach(p => store.marcarEnviado(p.tipo, p.rec.id, p.rec.updatedAt));
    }
    // 2) recebimento (com 2 min de folga para não perder gravações simultâneas)
    const ultima = store.getMeta('ultimaPuxada');
    const desde = ultima ? new Date(new Date(ultima).getTime() - 120000).toISOString() : '1970-01-01T00:00:00Z';
    let maior = ultima, mudou = false, pagina = 0;
    while (true) {
      const { data, error } = await client.from(TABELA)
        .select('id,kind,data,deleted,client_updated_at,server_updated_at')
        .gt('server_updated_at', desde)
        .order('server_updated_at', { ascending: true })
        .range(pagina * 1000, pagina * 1000 + 999);
      if (error) throw error;
      for (const l of data) {
        const rec = l.deleted ? { id: l.id, deleted: true, updatedAt: Number(l.client_updated_at) } : { ...l.data, id: l.id, updatedAt: Number(l.client_updated_at) };
        delete rec.fireAt;
        if (store.aplicarRemoto(l.kind, rec)) mudou = true;
        if (!maior || l.server_updated_at > maior) maior = l.server_updated_at;
      }
      if (data.length < 1000) break;
      pagina++;
    }
    if (maior) store.setMeta('ultimaPuxada', maior);
    const agora = new Date().toISOString();
    store.setMeta('ultimaSync', agora);
    atualizar({ ultima: agora, erro: null });
    if (mudou) store.notificarRemoto();
  } catch (e) {
    console.error('Erro de sincronização', e);
    let msg = e.message || 'Erro desconhecido';
    if (/relation .* does not exist|Could not find the table/i.test(msg)) msg = 'As tabelas ainda não foram criadas no Supabase. Rode o arquivo supabase/schema.sql (veja o guia).';
    else if (/JWT|token/i.test(msg)) msg = 'Sua sessão expirou. Saia e entre novamente.';
    atualizar({ erro: 'Falha ao sincronizar: ' + msg });
  } finally {
    sincronizando = false;
    atualizar({ ocupado: false });
    if (repetir) { repetir = false; setTimeout(sincronizar, 300); }
  }
}

function assinarTempoReal() {
  if (!client || !usuario || canal) return;
  try {
    canal = client.channel('planner-' + usuario.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABELA, filter: `user_id=eq.${usuario.id}` }, () => agendar(800))
      .subscribe();
  } catch (e) { console.warn('Tempo real indisponível', e); }
}

let timer = null;
export function agendar(ms = 1500) {
  clearTimeout(timer);
  timer = setTimeout(sincronizar, ms);
}

// ---------- inscrições de push (notificações com o app fechado) ----------
export async function salvarInscricaoPush(sub) {
  if (!client || !usuario) throw new Error('Entre na sua conta para ativar notificações com o app fechado.');
  const j = sub.toJSON();
  const { error } = await client.from('planner_push_subscriptions').upsert({
    user_id: usuario.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 250),
  }, { onConflict: 'endpoint' });
  if (error) throw error;
}

export async function removerInscricaoPush(endpoint) {
  if (!client || !usuario) return;
  await client.from('planner_push_subscriptions').delete().eq('endpoint', endpoint);
}
