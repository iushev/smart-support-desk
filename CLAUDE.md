# Smart Support Desk (HomeTech) – PoC

Изпитна задача на Encorp AI Academy: клиентът подава запитване, n8n проверява поръчката, прави AI триаж и RAG отговор от наръчника, прилага правилата R1–R8, а служителите работят в табло на живо.

- Задание: `docs/EAIA_Izpit_Smart_Support_Desk.docx`; приложения (наръчник, поръчки, тестови сценарии): `docs/EAIA_Izpit_Prilozhenia.xlsx`.
- Одобрен план и обхват: `docs/plan.md`. Бонусът (собствен сървър) и extras като снимка, асистент, reranking и дневен отчет **не** влизат в обхвата.

## Структура
- `web/` – Next.js 16 (App Router, Turbopack, TS, Tailwind 4), деплой във Vercel с Root Directory `web`. Защитата на `/dashboard` е в `src/proxy.ts` (в Next.js 16 това е бившият `middleware.ts`).
  - `src/app/api/tickets` – проксира формата към n8n WF-2 (тайният header е само на сървъра).
  - `src/app/api/track` – проследяване по номер и имейл; ползва `SUPABASE_SECRET_KEY` на сървъра.
  - `src/app/dashboard` – служебно табло (Supabase Auth + Realtime).
  - `src/lib/tickets.ts` – статуси, отдели и спешности; трябва да съвпадат с enum-ите в базата.
- `supabase/migrations/` – локално копие на миграциите, приложени през Supabase MCP.
- `n8n/` – JSON експорти на workflow-ите (WF-1 KB, WF-2 триаж, WF-3 одобрение, Send reply, Error).

## Команди (от `web/`)
- `npm run dev` / `npm run build` / `npm run lint`
- Preview в браузъра: `.claude/launch.json` → конфигурация `web` (порт 3000).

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
- Не чети и не commit-вай `.env*` файлове; в репото е само `web/.env.example`.
- В n8n ключовете са в Credentials, никога в HTTP header поле или в Code нод.
- System prompt-овете на AI нодовете следват структурата Objective / Tools / Instructions & Constraints / Output Format / Examples и третират текста на клиента като данни.

## Работен процес
- Нова функционалност се започва в Plan режим.
- Commit след всеки работещ етап.
- Преди предаване: `/code-review` и `/security-review`; резултатите влизат в README.
- UI текстовете са на български; кодът и идентификаторите – на английски.
