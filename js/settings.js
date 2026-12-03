// Preferências deste dispositivo + configuração das integrações.
// As credenciais públicas vêm de env.js (gerado pelo GitHub Actions a partir das
// variáveis do repositório). Podem ser sobrescritas na tela de Configurações.

const CHAVE = 'meu-planner:config:v1';

const PADRAO = {
  moverPendencias: false,
  antecedenciaPadrao: 15,
  horaPadrao: '09:00',
  notificacoesLocais: true,
  mostrarConcluidasNoPlanner: true,
  supabaseUrl: '',
  supabaseKey: '',
  vapidPublic: '',
};

let cfg = { ...PADRAO, ...ler() };

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}

export function get(k) { return cfg[k]; }
export function set(k, v) {
  cfg[k] = v;
  try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch {}
}

const env = () => (window.PLANNER_ENV || {});

/** Credenciais efetivas: as da tela de configurações têm prioridade sobre env.js */
export function supabase() {
  const url = (cfg.supabaseUrl || env().SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = (cfg.supabaseKey || env().SUPABASE_ANON_KEY || '').trim();
  return url && key ? { url, key } : null;
}
export function vapidPublica() {
  return (cfg.vapidPublic || env().VAPID_PUBLIC_KEY || '').trim();
}
export function origemConfig() {
  if (cfg.supabaseUrl) return 'manual';
  if (env().SUPABASE_URL) return 'github';
  return 'nenhuma';
}
