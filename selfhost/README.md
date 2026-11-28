# Smart Support Desk – бонус „Пълен продукт“ (собствен сървър)

Същият продукт като основната задача (виж [../README.md](../README.md)), но на собствен DigitalOcean droplet във Frankfurt, **без Vercel и без Supabase**.

| | Основна задача | Бонус (`selfhost/`) |
|---|---|---|
| Фронтенд | Vercel | Docker контейнер `hometech-app` (Next.js 16 standalone, non-root) |
| База | Supabase Postgres + RLS | Postgres 17 + pgvector, роли с минимални права |
| Вход за служители | Supabase Auth | Better Auth (email + парола, без публична регистрация) |
| Табло на живо | Supabase Realtime | Postgres `LISTEN/NOTIFY` → Server-Sent Events |
| Vector store | Supabase Vector Store | PGVector Store (схема `kb`) |
| Reverse proxy / TLS | Vercel | NGINX Proxy Manager + Let’s Encrypt |
| Деплой | git push → Vercel | GitHub Actions → GHCR → ръчен release в Portainer |

## Архитектура

```
Интернет ─► Cloud Firewall (80/443; 22 и 9443 само от моето IP)
          ─► NGINX Proxy Manager (TLS) ─┬─► hometech-app:3000  (app.hometech.aris-soft.eu)
                                         └─► hometech-n8n:5678  (n8n.hometech.aris-soft.eu)
hometech-app ──(вътрешна мрежа, таен header)──► http://n8n:5678/webhook/hometech-intake
hometech-app, hometech-n8n ──► hometech-postgres (мрежа `backend`, internal, без публикуван порт)
```

- Stack-ът (`docker-compose.yml`) съдържа `app`, `postgres` и `n8n`. NGINX Proxy Manager и Portainer вече работят на droplet-а и се преизползват. **Никоя услуга от stack-а не публикува порт.** `app` и `n8n` са в Docker мрежата на NPM (`PROXY_NETWORK`), а Postgres е само във вътрешната мрежа `backend`.
- Браузърът говори само с `app`. App-ът вика n8n webhook-а по вътрешната мрежа с таен header (Header Auth), така че адресът му не стига до браузъра. Публичният `n8n.` домейн е за редактора и за линковете от Gmail „Send and Wait“.

## Файлове
| Път | Какво |
|---|---|
| `docker-compose.yml` | stack-ът `hometech` |
| `.env.example` | имената на променливите; реалният `.env` е само на сървъра (chmod 600) |
| `db/init/` | схема, роли (`app_user`, `n8n_app`, `n8n`), таблици на Better Auth, права, seed на поръчките |
| `app/` | Next.js приложението (копие на `web/` с Postgres, Better Auth и SSE вместо Supabase) |
| `n8n/` | self-hosted версии на workflow-ите + `transform.py`, който ги прави от експортите в `../n8n/` |
| `scripts/` | `init-env.sh` (генерира тайните), `backup.sh`, `restore-test.sh` |
| `cloud-init.yaml`, `docs/firewall.md` | изискванията към сървъра и firewall-а |
| `../.github/workflows/selfhost.yml` | CI: PR → lint, typecheck, тестове, build; main → image в GHCR |

## Сигурност на базата
- `app_user` чете `orders`, `tickets` и логовете и може да променя само `status`, `status_reason`, `final_reply` и `handled_by`. Има достъп и до таблиците на Better Auth. Няма достъп до базата знания.
- `n8n_app` чете `orders`, пише в `tickets` и логовете и е собственик само на схемата `kb`, където е `kb_documents`. PGVector нодът изисква `CREATE TABLE IF NOT EXISTS`, затова той има CREATE само там, не и в `public`.
- `n8n` е собственик на отделната база `n8n` (метаданните на n8n).
- Postgres не е достъпен извън Docker мрежата `backend`.

## Деплой
1. Клонирай репото в `/home/deploy/smart-support-desk` на сървъра. В папката `selfhost/` пусни `PROXY_NETWORK=<мрежата на NPM> ./scripts/init-env.sh`.
2. Пусни stack-а: `docker compose up -d` в `selfhost/`.
3. В NPM добави два proxy hosts с Let’s Encrypt и Websockets:
   - `app.hometech.aris-soft.eu` → `hometech-app:3000`
   - `n8n.hometech.aris-soft.eu` → `hometech-n8n:5678`
4. Настрой n8n:
   - създай owner акаунт;
   - добави credentials:
     - `Postgres HomeTech (n8n_app)`: host `postgres`, база `hometech`, потребител `n8n_app`;
     - OpenAI;
     - Gmail: redirect URL `https://n8n.hometech.aris-soft.eu/rest/oauth2-credential/callback`;
     - Header Auth: `X-Webhook-Secret` = `N8N_WEBHOOK_SECRET`.
   - импортирай `n8n/WF-*.json`, избери WF-3 и Error Workflow-а, активирай WF-2 и WF-3 и пусни WF-1.
5. Създай служител: `docker exec -it hometech-app node scripts/create-staff.mjs <email> "<име>"`.
6. Бекъп: добави cron за `scripts/backup.sh` и провери възстановяването с `scripts/restore-test.sh`.

## Release
- Merge в `main` пуска GitHub Actions. Те билдват image-а и го публикуват в `ghcr.io/iushev/smart-support-desk-app` с тагове `1.0.<run>`, `sha-…` и `latest`.
- Автоматичен deploy няма.
- В Portainer: Containers → `hometech-app` → **Recreate** с „Re-pull image“. Конкретна версия се избира с `APP_VERSION` в `.env`.
