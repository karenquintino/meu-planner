// Lembretes e notificações.
// 1) Notificações locais: funcionam enquanto o planner estiver aberto ou em segundo plano
//    recente (aba/app aberto). Lembretes perdidos são avisados ao reabrir.
// 2) Notificações push (app fechado): o servidor (Supabase Edge Function) envia na hora certa.
import * as store from './store.js';
import * as settings from './settings.js';
import * as sync from './sync.js';
import { todas, momentoLembrete, categoria } from './tasks.js';
import { formatarData } from './util.js';

const JANELA_ATRASO = 12 * 3600 * 1000; // avisa lembretes perdidos nas últimas 12 h
let intervalo = null;

export const suportado = () => 'Notification' in window && 'serviceWorker' in navigator;
export const pushSuportado = () => suportado() && 'PushManager' in window;
export const permissao = () => (suportado() ? Notification.permission : 'unsupported');

export async function pedirPermissao() {
  if (!suportado()) throw new Error('Este navegador não suporta notificações.');
  const r = await Notification.requestPermission();
  if (r !== 'granted') throw new Error(r === 'denied'
    ? 'As notificações foram bloqueadas. Libere nas configurações do site/navegador (ícone de cadeado ao lado do endereço).'
    : 'Permissão não concedida.');
  return r;
}

export function tagDe(id, quando) { return `lembrete-${id}-${quando}`; }

async function exibir(t, quando, atrasado = false) {
  const reg = await navigator.serviceWorker.ready;
  const partes = [];
  if (t.time) partes.push(`${formatarData(t.date)} às ${t.time}`); else if (t.date) partes.push(formatarData(t.date));
  const cat = categoria(t.category);
  if (cat) partes.push(cat.nome);
  if (atrasado) partes.unshift('Lembrete perdido');
  await reg.showNotification(t.title || 'Lembrete', {
    body: partes.join(' · ') + (t.notes ? `\n${t.notes.slice(0, 120)}` : ''),
    tag: tagDe(t.id, quando),
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    data: { url: `./#tarefa/${t.id}`, taskId: t.id },
    requireInteraction: t.priority === 'urgente' || t.status === 'urgente',
    actions: [{ action: 'concluir', title: 'Concluir' }, { action: 'abrir', title: 'Abrir' }],
  });
}

/** Verifica lembretes vencidos e dispara os que ainda não foram mostrados neste aparelho */
export async function verificar() {
  if (!settings.get('notificacoesLocais') || permissao() !== 'granted') return;
  const agora = Date.now();
  const mostrados = store.getMeta('lembretesMostrados') || {};
  let alterou = false;
  for (const t of todas()) {
    const quando = momentoLembrete(t);
    if (!quando || quando > agora || agora - quando > JANELA_ATRASO) continue;
    const chave = tagDe(t.id, quando);
    if (mostrados[chave]) continue;
    mostrados[chave] = agora;
    alterou = true;
    try { await exibir(t, quando, agora - quando > 5 * 60000); } catch (e) { console.warn(e); }
  }
  if (alterou) {
    // limpa registros com mais de 3 dias
    for (const [k, v] of Object.entries(mostrados)) if (agora - v > 3 * 86400000) delete mostrados[k];
    store.setMeta('lembretesMostrados', mostrados);
  }
}

export function iniciar() {
  if (!suportado()) return;
  clearInterval(intervalo);
  intervalo = setInterval(verificar, 20000);
  verificar();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(); });
}

export async function testar() {
  if (permissao() !== 'granted') await pedirPermissao();
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('Meu Planner', {
    body: 'As notificações estão funcionando neste aparelho. ✿',
    tag: 'teste', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: './' },
  });
}

/** Próximos lembretes (para mostrar nas configurações) */
export function proximos(limite = 5) {
  const agora = Date.now();
  return todas().map(t => ({ t, quando: momentoLembrete(t) }))
    .filter(x => x.quando && x.quando > agora)
    .sort((a, b) => a.quando - b.quando).slice(0, limite);
}

// ---------------- Push (app fechado) ----------------
function b64ParaBytes(b64) {
  const p = '='.repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

export async function estadoPush() {
  if (!pushSuportado()) return { suportado: false };
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return { suportado: true, ativo: !!sub, temChave: !!settings.vapidPublica(), conectado: !!sync.usuarioAtual() };
}

export async function ativarPush() {
  if (!pushSuportado()) throw new Error('Este navegador não suporta notificações push.');
  const chave = settings.vapidPublica();
  if (!chave) throw new Error('Falta a chave pública VAPID. Veja o guia (passo de notificações push).');
  if (!sync.usuarioAtual()) throw new Error('Entre na sua conta (Sincronização) antes de ativar.');
  await pedirPermissao();
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    // se a chave mudou, recria a inscrição
    const atual = sub.options?.applicationServerKey;
    if (atual && btoa(String.fromCharCode(...new Uint8Array(atual))) !== btoa(String.fromCharCode(...b64ParaBytes(chave)))) {
      await sub.unsubscribe(); sub = null;
    }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaBytes(chave) });
  await sync.salvarInscricaoPush(sub);
  // garante que os lembretes (com horário calculado) estejam no servidor
  sync.agendar(200);
  return true;
}

export async function desativarPush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    try { await sync.removerInscricaoPush(sub.endpoint); } catch (e) { console.warn(e); }
    await sub.unsubscribe();
  }
}
