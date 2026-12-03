# ✿ Meu Planner

Planner digital para organizar tarefas, compromissos, prazos e pendências de trabalho.
Funciona no celular Android e no computador, pode ser instalado como aplicativo, funciona offline
e sincroniza entre aparelhos.

---

## O que já vem pronto

| Área | O que faz |
|---|---|
| **Início** | Tarefas de hoje, concluídas, pendentes, urgentes, atrasadas, total do mês, % de conclusão, gráfico da semana, próximos compromissos e observações importantes. Todos os cartões são clicáveis. |
| **Meu planner** | 12 meses (com troca de ano). Ver só os dias com tarefas ou o mês inteiro. Adicionar, editar (título e observações do dia), mudar a data e excluir dias. |
| **Calendário** | Calendário mensal com pontinhos coloridos por prioridade. Toque num dia para ver e adicionar tarefas. |
| **Tarefas** | Busca, filtros (mês, data, prioridade, status, categoria), atalhos (atrasadas, urgentes, recorrentes…) e reorganização da ordem. |
| **Pendências** | Atrasadas, urgentes, pendentes, importantes, em andamento e sem data. |
| **Anotações** | Anotações gerais e "observações importantes" fixadas no topo. |
| **Histórico** | Todas as tarefas concluídas, com busca. Desmarque para reabrir. |
| **Configurações** | Conta e sincronização, notificações, categorias, backup (.json), exportação para planilha (.csv), importação e preferências. |

Cada tarefa tem nome, descrição, data, horário, categoria, prazo, prioridade, status, repetição e lembrete.
Dá para editar, excluir (com "desfazer"), duplicar, mudar a data e reordenar.

O app já funciona **sem nenhuma configuração**, salvando tudo no aparelho. Os passos 2 e 3 abaixo
ativam a sincronização e as notificações com o app fechado.

---

## Passo 1 — Publicar no GitHub (≈ 10 min)

1. Entre em **github.com** com a conta `karenquintino`.
2. Clique em **+** (canto superior direito) › **New repository**.
   - Nome: `meu-planner` · Visibilidade: **Public** · clique **Create repository**.
3. Na página do repositório vazio, clique em **uploading an existing file**.
4. Descompacte o arquivo `meu-planner.zip` no seu computador, abra a pasta `meu-planner`
   e **arraste todo o conteúdo dela** (não a pasta em si) para a página.
   > ⚠️ A pasta `.github` começa com ponto e pode ficar oculta. No Windows: Explorador › Exibir › marcar
   > "Itens ocultos". No Mac: `Cmd + Shift + .`. Sem ela a publicação automática não acontece.
5. Clique **Commit changes**.
6. Vá em **Settings › Pages** e, em **Source**, escolha **GitHub Actions**.
7. Vá na aba **Actions**: o fluxo "Publicar no GitHub Pages" vai rodar (se não rodar, clique nele ›
   **Run workflow**). Quando ficar verde, o planner estará em:

   **https://karenquintino.github.io/meu-planner/**

A partir daí, qualquer alteração enviada ao repositório é publicada automaticamente.

---

## Passo 2 — Sincronização entre celular e computador (Supabase, gratuito, ≈ 15 min)

1. Crie uma conta em **supabase.com** › **New project**. Escolha um nome, uma senha forte para o banco
   e a região **South America (São Paulo)**. Aguarde a criação.
2. **Criar as tabelas:** menu **SQL Editor** › **New query** › cole todo o conteúdo de
   `supabase/schema.sql` › **Run**. Deve aparecer "Success".
3. **Copiar os dados públicos do projeto:** **Project Settings › API Keys** (ou **Data API**):
   - **Project URL** (ex.: `https://abcdxyz.supabase.co`)
   - **Publishable key** (ou, na aba *Legacy*, a chave **anon public**)
   > ❌ Nunca copie a **secret** / **service_role**. O processo de publicação recusa essa chave por segurança.
4. **Configurar o login:** **Authentication › URL Configuration**:
   - **Site URL:** `https://karenquintino.github.io/meu-planner/`
   - **Redirect URLs:** adicione o mesmo endereço.
   - (Opcional) Em **Authentication › Sign In / Providers › Email**, desligue "Confirm email" para entrar sem
     precisar confirmar pelo e-mail.
5. **Colocar os dados no GitHub:** no repositório, **Settings › Secrets and variables › Actions** ›
   aba **Variables** › **New repository variable**. Crie:

   | Nome | Valor |
   |---|---|
   | `SUPABASE_URL` | a Project URL |
   | `SUPABASE_ANON_KEY` | a publishable/anon key |

6. Aba **Actions** › "Publicar no GitHub Pages" › **Run workflow** (para publicar com os dados novos).
7. Abra o planner › **Configurações** › **Criar conta** (e-mail e senha). Depois, no outro aparelho,
   use **Entrar** com o mesmo e-mail e senha. Pronto: tudo sincronizado.

> Por que essas chaves podem ficar no site? A URL e a chave *publishable/anon* são públicas por natureza.
> Quem protege os seus dados são as regras de segurança (RLS) criadas pelo `schema.sql`: cada conta só
> consegue ler e alterar os próprios registros.

---

## Passo 3 — Notificações com o app fechado (push) (≈ 20 min)

Sem este passo, os lembretes já funcionam **enquanto o planner estiver aberto ou em segundo plano**
(e lembretes perdidos são avisados assim que você abre o app). Para receber avisos **com o app fechado**,
é preciso um servidor que envie a notificação na hora certa. Ele roda gratuitamente no próprio Supabase.

**3.1 Gerar as chaves VAPID (uma única vez)**
Abra o planner publicado › **Configurações › Avançado › Gerar par de chaves**. Copie as duas:
- `VAPID_PUBLIC_KEY` (pública) → vai no GitHub
- `VAPID_PRIVATE_KEY` (privada) → vai **somente** no Supabase. Nunca no GitHub.

**3.2 Chave pública no GitHub**
Settings › Secrets and variables › Actions › Variables › crie `VAPID_PUBLIC_KEY` com a chave pública.
Depois rode novamente o fluxo em **Actions**.

**3.3 Criar a função no Supabase**
1. Menu **Edge Functions** › **Deploy a new function** › **Via Editor**.
2. Nome: `enviar-lembretes`. Apague o código de exemplo e cole todo o conteúdo de
   `supabase/functions/enviar-lembretes/index.ts`. Clique **Deploy**.
3. Nos detalhes/configurações da função, **desligue "Verify JWT" / "Enforce JWT verification"**
   (a função usa uma senha própria, o `CRON_SECRET`).
4. **Edge Functions › Secrets** (ou Project Settings › Edge Functions) › adicione:

   | Nome | Valor |
   |---|---|
   | `VAPID_PUBLIC_KEY` | a chave pública |
   | `VAPID_PRIVATE_KEY` | a chave privada |
   | `VAPID_SUBJECT` | `mailto:seu-email@exemplo.com` |
   | `CRON_SECRET` | invente uma senha longa (ex.: 30 letras e números aleatórios) |

**3.4 Agendar a verificação a cada minuto**
Abra `supabase/cron.sql`, troque `SEU-PROJETO` pelo identificador do projeto (o pedaço antes de
`.supabase.co`) e `SEU-CRON-SECRET` pela senha do passo anterior. Cole no **SQL Editor** › **Run**.

**3.5 Ativar em cada aparelho**
No planner (já com a conta conectada): **Configurações › Lembretes e notificações › Ativar push neste aparelho**.
Faça isso no celular e no computador. Use **Enviar notificação de teste** para conferir a permissão.

**Para conferir se está funcionando:** crie uma tarefa com lembrete para daqui a 2 minutos, feche o app
e aguarde. No SQL Editor, `select * from net._http_response order by created desc limit 5;` mostra as
respostas da função (`"enviados": 1` indica sucesso).

### Limitações reais das notificações (para não haver surpresas)
- **Precisão:** os avisos chegam com até ~1 minuto de diferença (o agendador roda a cada minuto).
- **Android:** funciona com o app fechado. Instale o planner na tela inicial e, se o celular tiver
  economia de bateria agressiva, permita que o Chrome rode em segundo plano.
- **Computador:** o navegador (Chrome/Edge) precisa estar aberto, mesmo minimizado. Com ele totalmente
  fechado, o aviso chega quando você abrir o navegador (se não tiver passado de 1 hora).
- **iPhone:** só funciona com o app instalado na Tela de Início (iOS 16.4 ou superior).
- O Supabase gratuito pausa projetos sem uso por 7 dias; usando o planner normalmente, isso não acontece.

---

## Instalar no celular Android

1. Abra **https://karenquintino.github.io/meu-planner/** no **Chrome**.
2. Toque nos **três pontinhos ⋮** › **Instalar app** (ou "Adicionar à tela inicial").
3. O ícone do planner aparece na tela inicial e abre em tela cheia, como um aplicativo.
4. Abra, vá em **Configurações**, entre na sua conta e ative as notificações.

**No computador:** abra o endereço no Chrome ou Edge e clique no ícone de instalar na barra de endereço
(ou menu ⋮ › *Instalar Meu Planner*).

---

## Segurança e backup

- Credenciais ficam nas **Variables do GitHub** (públicas por natureza) e nos **Secrets do Supabase**
  (privadas). Nenhuma chave privada fica no código.
- O `.gitignore` impede o envio de arquivos `.env`.
- O processo de publicação **falha de propósito** se a chave secreta for colocada no lugar errado.
- Faça um backup de vez em quando em **Configurações › Exportar backup (.json)**. Para restaurar,
  use **Importar backup** (opção "Mesclar" mantém o que já existe).
- Se perder a internet, tudo continua funcionando; as alterações são enviadas quando a conexão voltar.

---

## Estrutura dos arquivos

```
index.html               página do aplicativo
env.js                   configurações públicas (gerado automaticamente na publicação)
manifest.webmanifest     dados do app instalável (nome, ícones, cores)
sw.js                    service worker: offline, notificações e push
css/styles.css           identidade visual
js/app.js                navegação e inicialização
js/views.js              telas (início, planner, calendário, tarefas, pendências, anotações, histórico)
js/views-config.js       tela de configurações
js/ui.js                 formulários, janelas, ícones e itens de tarefa
js/tasks.js              regras das tarefas (status, prioridades, recorrência, lembretes)
js/store.js              salvamento automático no aparelho
js/sync.js               sincronização com o Supabase
js/notify.js             lembretes e notificações
supabase/schema.sql      tabelas, segurança (RLS) e fila de lembretes
supabase/cron.sql        agendamento a cada minuto
supabase/functions/enviar-lembretes/index.ts   função que envia as notificações push
.github/workflows/deploy.yml   publicação automática no GitHub Pages
```

## Problemas comuns

| Sintoma | Solução |
|---|---|
| Site mostra 404 | Confira Settings › Pages › Source = GitHub Actions e se o fluxo em Actions ficou verde. |
| "As tabelas ainda não foram criadas" | Rode `supabase/schema.sql` no SQL Editor. |
| Não consigo entrar após criar conta | Confirme pelo link do e-mail ou desligue "Confirm email" (Passo 2.4). |
| Botão "Ativar push" desabilitado | Falta `VAPID_PUBLIC_KEY` no GitHub (rode o fluxo de novo) ou você não está conectada. |
| Notificações bloqueadas | No Chrome: cadeado ao lado do endereço › Notificações › Permitir. No Android: Configurações › Apps › Chrome/Planner › Notificações. |
| Push não chega com o app fechado | Veja `net._http_response`. Erro 401 = `CRON_SECRET` diferente no cron e na função. "Configure VAPID…" = faltam segredos. |
| Mudanças não aparecem no app instalado | Feche e abra o app; aparecerá "Nova versão disponível › Atualizar". |
