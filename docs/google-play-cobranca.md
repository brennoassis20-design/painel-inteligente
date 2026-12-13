# Chama Acesa: cobrança pelo Google Play (app Android)

Vale só para o app da Play Store (pacote `com.prumadigital.chamaacesa`). Web e iPhone continuam com teste de 3 dias + checkout Eduzz (R$ 19,90/mês ou R$ 147). Dentro do app Android não aparece nenhum link da Eduzz.

## 1. Play Console: criar os produtos (IDs exatos)
1. Monetizar > Produtos > Assinaturas > Criar: ID `premium_mensal`, plano base `mensal` (renovação mensal automática), preço R$ 9,90. Ativar.
2. Monetizar > Produtos > Produtos únicos > Criar: ID `premium_vitalicio`, preço R$ 79,90. Ativar.
3. O app precisa estar publicado em uma faixa de teste (interno serve) para a compra funcionar. Cadastre seu Gmail em "Testadores de licença" para testar sem cobrar.

## 2. Google Cloud: conta de serviço
1. Console do Google Cloud > projeto vinculado ao Play Console > ativar a API "Google Play Android Developer API".
2. IAM > Contas de serviço > criar (ex.: `chama-play`) > Chaves > Adicionar chave > JSON. Baixe o arquivo.
3. Play Console > Usuários e permissões > Convidar o e-mail da conta de serviço com permissão "Ver informações do app" e "Gerenciar pedidos e assinaturas". (Pode levar algumas horas para valer.)
4. Converter o JSON em base64 (no Terminal): `base64 -i chave.json | tr -d '\n'` e guardar o resultado na env abaixo.

## 3. Banco (Supabase)
Rodar o SQL `supabase/migrations/20261212_chama_google_play.sql` (tabela que liga o `purchaseToken` ao e-mail, usada pelas notificações). Os produtos `chama-acesa-mensal` e `chama-acesa-21-dias` já existem na área e precisam estar em `CHAMA_PRODUCT_SLUGS`.

## 4. Notificações em tempo real (renovação/cancelamento)
1. Google Cloud > Pub/Sub > criar tópico (ex.: `chama-play-rtdn`).
2. Dar ao e-mail `google-play-developer-notifications@system.gserviceaccount.com` o papel "Publicador do Pub/Sub" no tópico.
3. No tópico, criar uma assinatura do tipo Push com o endpoint: `https://<domínio do painel>/api/webhooks/google-play?secret=<GOOGLE_PLAY_RTDN_SECRET>`.
4. Play Console > Monetizar > Configuração de monetização > Notificações em tempo real: informar o nome completo do tópico e usar "Enviar notificação de teste".

## 5. Variáveis de ambiente (Vercel)
| Env | Valor |
|---|---|
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | JSON da conta de serviço em base64 |
| `GOOGLE_PLAY_RTDN_SECRET` | texto aleatório longo (o mesmo do `?secret=`) |
| `NEXT_PUBLIC_CHAMA_PLAY_BILLING` | `off` (padrão: Android mostra "Premium em breve") ou `on` |

Sem `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` as rotas respondem 503 "cobrança do Google ainda não configurada". `NEXT_PUBLIC_*` é embutida no build: depois de mudar, republicar.

## 6. App Android (TWA)
- `start_url` = `/chama-acesa/?app=android` (o site grava a plataforma em localStorage + cookie `chama_plataforma=android`).
- O TWA precisa habilitar o Play Billing (Bubblewrap: `playBilling` ligado; recurso `delegation` do Digital Goods).

## 7. Ordem para ligar
1. Produtos + conta de serviço + SQL + envs (flag ainda `off`).
2. Testar em faixa interna com testador de licença, flag `on` só nessa build/ambiente.
3. Notificações de teste do Pub/Sub chegando como 200.
4. Flag `on` em produção.

## Rotas
- `POST /api/membros/chama-google-play` (usuário logado): `{ sku, purchaseToken }`. Valida no Google, confirma (acknowledge), grava `mp_access` (provider `google_play`; `chama-acesa-mensal` com vencimento = `expiryTime`, `chama-acesa-21-dias` sem vencimento).
- `POST /api/webhooks/google-play?secret=...`: RTDN; reconsulta a assinatura e atualiza vencimento/status.

## Riscos e pendências
- Quem forjar o cookie `chama_plataforma=android` na web ganha o núcleo grátis (risco aceito).
- TODO: gratidão/doação no Android também teria de ser Play Billing; está escondida.
- TODO: reembolso de produto único via RTDN (`oneTimeProductNotification`) já reconsulta, mas não foi testado com compra real.
