# Smart Support Desk (HomeTech) – PoC

Изпитна задача на Encorp AI Academy: клиентът подава запитване, n8n проверява поръчката, прави AI триаж и RAG отговор от наръчника, прилага правилата R1–R8, а служителите работят в табло на живо.

- Задание: `docs/EAIA_Izpit_Smart_Support_Desk.docx`; приложения (наръчник, поръчки, тестови сценарии): `docs/EAIA_Izpit_Prilozhenia.xlsx`.
- Одобрен план и обхват: `docs/plan.md` (основна задача). Бонусът „Пълен продукт“ (собствен сървър) е направен в `selfhost/` – виж `selfhost/README.md`. Extras като снимка, асистент, reranking и дневен отчет **не** влизат в обхвата.
- Две версии на един продукт: `web/` + `supabase/` + `n8n/` (Vercel/Supabase) и `selfhost/` (Docker на droplet). Промяна в UI или в правилата обикновено трябва да се пренесе и в двете.

## Структура
- `web/` – Next.js 16 (App Router, Turbopack, TS, Tailwind 4), деплой във Vercel с Root Directory `web`. Защитата на `/dashboard` е в `src/proxy.ts` (в Next.js 16 това е бившият `middleware.ts`).
  - `src/app/api/tickets` – проксира формата към n8n WF-2 (тайният header е само на сървъра).
  - `src/app/api/track` – проследяване по номер и имейл; ползва `SUPABASE_SECRET_KEY` на сървъра.
  - `src/app/dashboard` – служебно табло (Supabase Auth + Realtime).
  - `src/lib/tickets.ts` – статуси, отдели и спешности; трябва да съвпадат с enum-ите в базата.
- `supabase/migrations/` – локално копие на миграциите, приложени през Supabase MCP.
- `n8n/` – JSON експорти на workflow-ите от n8n (WF-1 KB, WF-2 триаж, WF-3 одобрение, Error). Кодът на Code нодовете и промптовете са в `n8n/src/`. `n8n/build_workflows.py` е направил първата версия; не го пускай върху експортите, защото ще ги презапише.
- `selfhost/` – бонусът на собствен сървър:
  - `app/`: копие на `web/` с `pg`, Better Auth и SSE вместо Supabase. Тестовете са с Vitest и зареждат `n8n/src/code`.
  - `db/init/`: SQL при първото пускане на Postgres – роли `app_user`, `n8n_app`, `n8n`; базата знания е в схема `kb`.
  - `n8n/`: workflow-ите с Postgres и PGVector нодове. `transform.py` ги прави от `../n8n/WF-*.json`.
  - `docker-compose.yml`, `scripts/` (тайни, бекъп, тест на възстановяването), `docs/firewall.md`.
- `.github/workflows/selfhost.yml` – CI за `selfhost/`. При merge в `main` публикува `ghcr.io/iushev/smart-support-desk-app:1.0.<run>`.

## Команди
- `web/`: `npm run dev` / `npm run build` / `npm run lint`
- `selfhost/app/`: също `npm run typecheck` и `npm test` (Vitest)
- Preview в браузъра: `.claude/launch.json` → конфигурация `web` (порт 3000).

## Self-hosted (бонус)
- Droplet `64.227.122.57`, SSH като `deploy`. Репото е в `~/smart-support-desk`, а stack-ът се пуска от `selfhost/` (`docker compose`).
- Домейни: `app.hometech.aris-soft.eu` → `hometech-app:3000`, `n8n.hometech.aris-soft.eu` → `hometech-n8n:5678`. Proxy hosts са в съществуващия NGINX Proxy Manager (мрежа `proxy`); n8n host-ът изисква Websockets Support.
- Release:
  1. merge в `main`;
  2. CI публикува image `1.0.<run>`;
  3. `APP_VERSION` в `selfhost/.env` на сървъра;
  4. Recreate на `hometech-app` (Portainer или `docker compose up -d app`).
- `selfhost/.env` на сървъра съдържа тайните (chmod 600). Не го чети и не го показвай.
- Не задавай глобални `pg` type parser-и за `timestamptz`: Better Auth сравнява `session.expiresAt` с `Date`.
- Локално: Docker с `pgvector/pgvector`, init скриптовете от `selfhost/db/init` и launch конфигурацията `selfhost-app` (порт 3100).

## Supabase
- Проект `smart-support-desk`, id `ohzrupodwjhcnamoqpcg`, регион eu-central-1.
- Схемата се променя **само през Supabase MCP** (`apply_migration`) – по заданието няма ръчно писан SQL в редактора. След всяка миграция:
  - запиши копие в `supabase/migrations/<version>_<name>.sql`;
  - пусни `get_advisors` (security) – не трябва да има грешки.
- RLS е включен на всяка таблица. `anon` няма никакви права. Служителите имат достъп чрез `private.is_staff()`, който проверява таблицата `support_staff`.
  - `authenticated` може да update-ва в `tickets` само `status`, `status_reason`, `final_reply` и `handled_by`.
  - `kb_documents` и `match_documents` са достъпни само за service_role (n8n).
- Embeddings: OpenAI `text-embedding-3-large` → `vector(3072)`, без ANN индекс. pgvector индексира `vector` до 2000 измерения; ако трябва индекс, той е HNSW върху `halfvec`.
- Статуси: New, Auto-answered, Waiting for approval, Approved & sent, Rejected, Manual review, Closed.

## Договор API → n8n WF-2
- Заявка: `POST` с header `N8N_WEBHOOK_HEADER_NAME: N8N_WEBHOOK_SECRET` и тяло `{ name, email, order_number, message }`.
- Успех: `{ ok: true, ticket_number, urgency }`.
- Грешка: `{ ok: false, code }`, където `code` е `ORDER_NOT_FOUND` или `EMAIL_MISMATCH` (R1); тя се превежда в `web/src/app/api/tickets/route.ts`.

## Бизнес правила
Ред: R1 → injection проверка → R6 → R2–R5 → R7 → R8. Датите и сумите идват от `orders`, никога от текста на клиента. AI определя само намерението; правилата решават резултата детерминистично в n8n. Пълната таблица е в `docs/plan.md`.

## Сигурност (задължително)
- Браузърът никога не вика n8n директно. В клиентския код не трябва да има адрес на webhook, ключ или токен.
- Само `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` може да са `NEXT_PUBLIC_*`. Всичко друго се ползва само в server код (`import "server-only"`).
- Не чети и не commit-вай `.env*` файлове. В репото са само `.env.example` файловете (`web/`, `selfhost/`, `selfhost/app/`).
- В n8n ключовете са в Credentials, никога в HTTP header поле или в Code нод.
- System prompt-овете на AI нодовете следват структурата Objective / Tools / Instructions & Constraints / Output Format / Examples и третират текста на клиента като данни.

## Работен процес
- Нова функционалност се започва в Plan режим.
- Commit след всеки работещ етап.
- Преди предаване: `/code-review` и `/security-review`; резултатите влизат в README.
- UI текстовете са на български; кодът и идентификаторите – на английски.
