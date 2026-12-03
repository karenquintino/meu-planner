// Supabase Edge Function: envia os lembretes do Meu Planner como notificações push.
// É chamada a cada minuto pelo agendador (pg_cron) — veja supabase/cron.sql.
//
// Segredos necessários (Supabase › Edge Functions › Secrets):
//   VAPID_PUBLIC_KEY   chave pública VAPID (a mesma configurada no GitHub)
//   VAPID_PRIVATE_KEY  chave privada VAPID (NUNCA coloque no GitHub)
//   VAPID_SUBJECT      ex.: mailto:seu-email@exemplo.com
//   CRON_SECRET        uma senha longa qualquer, a mesma usada em supabase/cron.sql
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já são fornecidas automaticamente pelo Supabase.
//
// Sem dependências externas: o protocolo Web Push (RFC 8291 + RFC 8292) é implementado
// aqui com a Web Crypto API.

// ---------------------------------------------------------------- base64url
export function b64uDecode(s: string): Uint8Array {
  const p = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
export function b64uEncode(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function concat(...partes: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
}
const enc = new TextEncoder();

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, tamanho: number): Promise<Uint8Array> {
  const chave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, chave, tamanho * 8);
  return new Uint8Array(bits);
}

/** Importa uma chave privada P-256 a partir de d (privada) e do ponto público não comprimido */
async function importarPrivada(d: string, publicaRaw: Uint8Array, uso: 'ECDSA' | 'ECDH'): Promise<CryptoKey> {
  const jwk = { kty: 'EC', crv: 'P-256', d, x: b64uEncode(publicaRaw.slice(1, 33)), y: b64uEncode(publicaRaw.slice(33, 65)), ext: true };
  return crypto.subtle.importKey('jwk', jwk, uso === 'ECDSA' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'ECDH', namedCurve: 'P-256' }, false, uso === 'ECDSA' ? ['sign'] : ['deriveBits']);
}

// ---------------------------------------------------------------- criptografia (RFC 8291, aes128gcm)
export async function criptografar(
  conteudo: Uint8Array, p256dh: string, auth: string,
  teste?: { salt: Uint8Array; asPrivadaD: string; asPublica: Uint8Array },
): Promise<Uint8Array> {
  const uaPublica = b64uDecode(p256dh);
  const segredo = b64uDecode(auth);
  let asPrivada: CryptoKey, asPublica: Uint8Array;
  if (teste) {
    asPrivada = await importarPrivada(teste.asPrivadaD, teste.asPublica, 'ECDH');
    asPublica = teste.asPublica;
  } else {
    const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
    asPrivada = par.privateKey;
    asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  }
  const uaChave = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartilhado = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaChave }, asPrivada, 256));
  const ikm = await hkdf(segredo, compartilhado, concat(enc.encode('WebPush: info\0'), uaPublica, asPublica), 32);
  const salt = teste?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const chaveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, chaveAes, concat(conteudo, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublica.length]), asPublica, cifrado);
}

// ---------------------------------------------------------------- VAPID (RFC 8292)
export async function cabecalhoVapid(endpoint: string, publica: string, privadaD: string, assunto: string, agora = Date.now()): Promise<string> {
  const aud = new URL(endpoint).origin;
  const h = b64uEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64uEncode(enc.encode(JSON.stringify({ aud, exp: Math.floor(agora / 1000) + 12 * 3600, sub: assunto })));
  const chave = await importarPrivada(privadaD, b64uDecode(publica), 'ECDSA');
  const assinatura = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, enc.encode(`${h}.${p}`)));
  return `vapid t=${h}.${p}.${b64uEncode(assinatura)}, k=${publica}`;
}

export async function enviarPush(
  inscricao: { endpoint: string; p256dh: string; auth: string },
  dados: unknown,
  vapid: { publica: string; privada: string; assunto: string },
): Promise<number> {
  const corpo = await criptografar(enc.encode(JSON.stringify(dados)), inscricao.p256dh, inscricao.auth);
  const resp = await fetch(inscricao.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await cabecalhoVapid(inscricao.endpoint, vapid.publica, vapid.privada, vapid.assunto),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '3600',
      Urgency: 'high',
    },
    body: corpo,
  });
  if (!resp.ok) console.warn('Push recusado', resp.status, await resp.text().catch(() => ''));
  return resp.status;
}

// ---------------------------------------------------------------- banco (REST do Supabase)
function env(nome: string): string {
  // deno-lint-ignore no-explicit-any
  const v = (globalThis as any).Deno?.env.get(nome);
  return v ?? '';
}

async function rest(caminho: string, init: RequestInit = {}) {
  const chave = env('SUPABASE_SERVICE_ROLE_KEY');
  const headers: Record<string, string> = { apikey: chave, 'Content-Type': 'application/json', ...(init.headers as Record<string, string> || {}) };
  if (chave.split('.').length === 3) headers.Authorization = `Bearer ${chave}`;
  const resp = await fetch(`${env('SUPABASE_URL')}/rest/v1/${caminho}`, { ...init, headers });
  if (!resp.ok) throw new Error(`Banco: ${resp.status} ${await resp.text()}`);
  return resp.status === 204 ? null : resp.json();
}

type Lembrete = { user_id: string; task_id: string; fire_at: string; title: string; body: string | null; urgent: boolean };
type Inscricao = { endpoint: string; user_id: string; p256dh: string; auth: string };

export async function processar(): Promise<Record<string, unknown>> {
  const vapid = { publica: env('VAPID_PUBLIC_KEY'), privada: env('VAPID_PRIVATE_KEY'), assunto: env('VAPID_SUBJECT') || 'mailto:planner@example.com' };
  if (!vapid.publica || !vapid.privada) throw new Error('Configure VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY nos segredos da função.');

  const agora = new Date();
  const limite = new Date(agora.getTime() - 30 * 60000); // ignora lembretes com mais de 30 min de atraso
  const lembretes: Lembrete[] = await rest(
    `planner_reminders?select=user_id,task_id,fire_at,title,body,urgent&sent_at=is.null&fire_at=lte.${encodeURIComponent(agora.toISOString())}&fire_at=gte.${encodeURIComponent(limite.toISOString())}&order=fire_at.asc&limit=300`,
  );
  if (!lembretes.length) return { enviados: 0 };

  const usuarios = [...new Set(lembretes.map((l) => l.user_id))];
  const inscricoes: Inscricao[] = await rest(`planner_push_subscriptions?select=endpoint,user_id,p256dh,auth&user_id=in.(${usuarios.join(',')})`);
  const removidas = new Set<string>();
  let enviados = 0, falhas = 0;

  for (const l of lembretes) {
    const quando = new Date(l.fire_at).getTime();
    const dados = {
      title: l.title || 'Lembrete',
      body: l.body || '',
      tag: `lembrete-${l.task_id}-${quando}`,
      url: `./#tarefa/${l.task_id}`,
      taskId: l.task_id,
      urgent: l.urgent,
    };
    for (const s of inscricoes.filter((i) => i.user_id === l.user_id && !removidas.has(i.endpoint))) {
      try {
        const st = await enviarPush(s, dados, vapid);
        if (st === 404 || st === 410) { // inscrição expirada
          removidas.add(s.endpoint);
          await rest(`planner_push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });
        } else if (st >= 200 && st < 300) enviados++;
        else falhas++;
      } catch (e) { falhas++; console.error(e); }
    }
    await rest(
      `planner_reminders?user_id=eq.${l.user_id}&task_id=eq.${encodeURIComponent(l.task_id)}&fire_at=eq.${encodeURIComponent(l.fire_at)}`,
      { method: 'PATCH', body: JSON.stringify({ sent_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } },
    );
  }
  return { lembretes: lembretes.length, enviados, falhas, inscricoesRemovidas: removidas.size };
}

// ---------------------------------------------------------------- servidor
// deno-lint-ignore no-explicit-any
const Deno_ = (globalThis as any).Deno;
if (Deno_?.serve) {
  Deno_.serve(async (req: Request) => {
    const segredo = env('CRON_SECRET');
    if (!segredo || req.headers.get('x-cron-secret') !== segredo) {
      return new Response(JSON.stringify({ erro: 'não autorizado' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    try {
      const r = await processar();
      return new Response(JSON.stringify(r), { headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      console.error(e);
      return new Response(JSON.stringify({ erro: String((e as Error).message || e) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  });
}
