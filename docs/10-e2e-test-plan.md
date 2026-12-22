# Plano de testes E2E (app)

Suíte Maestro em `app/.maestro/` (52 flows, cada um com `tags:` no cabeçalho). Runner: `app/scripts/e2e/run-e2e.sh`.

## Pré-requisitos (100% local, sem Supabase remoto)

O backend inteiro sobe nesta máquina: Postgres de teste (porta 54329), API (3000) e um **stub local do Supabase Auth** (porta 54431, `app/scripts/e2e/local-auth-server.mjs`). O stub serve o JWKS que a API usa para validar o JWT, `/auth/v1/user` e refresh para o supabase-js, e a exclusão de conta. Os usuários-persona e as receitas da autora vêm do seed (`api/prisma/seed-e2e-personas.ts` + `api/prisma/e2e-personas.json`).

1. Uma vez: `api/.env.test.local` precisa das variáveis de `api/.env.test.example` (`SUPABASE_URL`, `SUPABASE_JWKS_URL`, etc., todas apontando para `localhost:54431`). A porta 54421 não serve: ela está ocupada por outro projeto no Docker.
2. `cd app && npm run e2e:up` — sobe Postgres, migra, semeia, inicia stub e API e grava os tokens em `.maestro/.env.e2e` (ignorado pelo Git).
3. App: **development build Release** no simulador iOS 17.5 (o driver do Maestro 2.11 não inicia no iOS 26/27; Expo Go não serve porque não registra `suliv://`). Com o simulador bootado: `npm run e2e:build:ios` (compila com `xcodebuild`, assinatura ad-hoc para o Keychain funcionar, URLs do stub embutidas no bundle, `ios/` ignorado pelo Git). Rebuild só quando o código do app mudar.
4. `npm run e2e:smoke`, depois `npm run e2e:full`. Ao terminar: `npm run e2e:down`.

Os tokens de `SIGN_OUT` e `DELETE` são consumidos pelos flows; rode `npm run e2e:tokens` (com o stub no ar) e reponha `status` dos usuários antes de repetir uma rodada completa (o seed reativa as personas). Flows `offline` exigem `setAirplaneMode` (**somente Android**).

### Particularidades do iOS (já tratadas nos flows)

- `appId: ${APP_ID}`; o runner passa `-e APP_ID` (padrão `com.anonymous.suliv`) e os tokens via `-e`.
- `clearState` não limpa o Keychain, onde mora a sessão: todo flow começa com `clearKeychain`.
- O iOS pergunta "Open in suliv?" a cada link: toque opcional em `67%,55%` após cada `openLink` (alerta fora da hierarquia do app; coordenada válida para iPhone 15 Pro).
- O link com token é descartado se chegar antes do listener de auth: antes dele, o flow espera `login-email-input`.
- A galeria do sistema não é controlável pelo Maestro: `build-ios.sh` embute `EXPO_PUBLIC_E2E_SKIP_IMAGE_PICKER=true`, o app usa uma imagem gerada no cache (`src/lib/e2e-cover-image.ts`) e o subflow `pick-first-photo` só age se a galeria aparecer.
- O upload de imagem vai para o stub local (`EXPO_PUBLIC_CLOUDINARY_URL=http://localhost:54431`), não para o Cloudinary.

## Último estado conhecido (novembro de 2026)

- Passaram no iOS: `my-recipes-submit-blocked-without-image`, `my-recipes-empty-state-and-populated` e `my-recipes-edit-approved-reenters-moderation`.
- Falhavam na última execução, sem diagnóstico: `oauth-return` (teclado preso, "Início" não aparece) e `onboarding-happy-path` (para na etapa de alergias).
- Não rodados: perfis `offline`, `slow`, `destructive` e `empty-catalog`. A suíte completa ainda não fechou verde.
- `my-recipes-submit-error-retry` e `my-recipes-offline-create-sync-submit` usam modo avião e precisam de Android.

## Perfis de execução

| Comando | O que roda | Quando |
|---|---|---|
| `npm run e2e:smoke` | tag `smoke` (login, sessão, feed, tabs, termos/privacidade, splash, deep link) | todo PR / antes de merge |
| `npm run e2e:online` | tag `online` sem `slow`/`destructive` | noturno, iOS ou Android |
| `npm run e2e:offline` | tag `offline` | noturno, Android |
| `scripts/e2e/run-e2e.sh slow` | timers reais (preparo guiado completo, ~10 min) | noturno/release |
| `scripts/e2e/run-e2e.sh destructive` | sign-out e exclusão de conta | último da rodada |
| `npm run e2e:full` | online → offline → slow → destructive | release |
| `scripts/e2e/run-e2e.sh area:<tag>` | uma área (`auth`, `feed`, `cook`…) | depuração |

Resultados JUnit em `app/e2e-results/<perfil>.xml`.

## Matriz feature → flows

| Feature (catálogo) | Flows (prefixo) |
|---|---|
| 1 Autenticação / conta | `login`, `login-expired-magic-link`, `oauth-return`, `session-persistence`, `sign-out`, `account-deletion`, `settings-username-taken` |
| 2 Splash / offline | `splash-*` (5 flows) |
| 3 Onboarding | `onboarding-*` (3 flows) |
| 4–5 Feed / ranking | `feed-*` (3 flows); ordenação verificada via `search-compatible-first-with-badge` |
| 6 Busca / Ver tudo | `search-*` (4 flows), `feed-card-and-ver-tudo-navigation` |
| 7 Detalhe da receita | `recipe-detail-*` (5 flows), `recipe-not-found-state-view` |
| 8 Preparo guiado | `cook-*` (5 flows) |
| 9 Favoritos | `saved-*` (5 flows), `favorite-offline-uncached-shows-connection-message` |
| 10 Perfil / configurações | `settings-*` (4 flows, inclui `settings-terms-and-privacy` novo), `smoke-tab-navigation` novo |
| 11 Minhas receitas | `my-recipes-*` (6 flows) |
| 12 Painel admin | fora do app: Playwright em `admin/e2e/` |
| 13 Comentários / avaliações | `comments-*` (4 flows) |

## Lacunas conhecidas (não cobertas por flow)

- **Aba Semana (`plan`)**: apenas smoke de renderização; a tela usa dados estáticos do view model, sem regras a testar ainda.
- **Revogação de sessão (401)**: sem flow; coberta por testes unitários (UT-034/035). Desde o PR #13 a API também rejeita contas não ativas, o que permite criar um flow para conta apagada.
- **Verificações de backend** (eventos de analytics, `sync_operations`, reflexo de favoritos após reconexão): fora do YAML do Maestro, exigem checagem separada no banco de teste.
- **Painel admin ↔ app** (aprovar receita e vê-la no feed): sem flow cruzado; sugerido como próximo passo.
- **iOS offline**: `setAirplaneMode` não existe no iOS; esses flows só rodam em Android.
- **Catálogo vazio**: `feed-empty-catalog` (tag `empty-catalog`) precisa de um banco sem receitas aprovadas e fica fora de `online`/`full`; rode-o à parte.
- **OAuth e e-mail**: o stub não implementa provedores nem envia e-mail; os flows abrem os callbacks com tokens, como já faziam.

## Ordem e isolamento

Cada flow usa `clearState: true` e seu próprio par de tokens quando altera estado do usuário (tema, configurações, onboarding, autora, sign-out, exclusão). `PERSISTED` é compartilhado apenas por flows somente-leitura ou que desfazem o que fazem; por isso `destructive` roda por último.
