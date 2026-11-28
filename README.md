# Smart Support Desk – HomeTech

PoC на система за поддръжка за онлайн магазин за smart-home устройства. Клиентът подава запитване през уеб форма. Системата проверява поръчката и разбира запитването: отдел, настроение и спешност. После подготвя отговор **само** от наръчника за поддръжка и прилага политиката за връщане и гаранция. Накрая решава кое се отговаря автоматично и кое отива при човек. Служителите виждат всички запитвания в табло, което се обновява на живо.

- **Live:** https://smart-support-desk-eight.vercel.app
- **Табло:** `/dashboard`. Изисква вход; тестовият служебен акаунт е изпратен отделно с имейла.
- **Проследяване на запитване:** `/track`

## Архитектура

```
Браузър ──► Next.js на Vercel ──► n8n webhook ──► OpenAI (триаж, RAG агент)
            (форма, табло,         (Header Auth)   Supabase (orders, tickets, kb_documents, логове)
             API routes)                           Gmail (отговори, одобрение, известия)
   ▲                                                    │
   └──────── Supabase Realtime (таблото) ◄──────────────┘
```

| Слой | Технология | Отговорност |
|---|---|---|
| Фронтенд | Next.js 15 (App Router, TypeScript, Tailwind), Vercel | Публична форма, проследяване, служебно табло. API routes `/api/tickets` и `/api/track` работят само на сървъра. |
| Бизнес логика | n8n (self-hosted) | Проверка на поръчката, injection филтър, AI триаж, RAG отговор, правила R1–R8, човешко одобрение, имейли, Error Workflow. |
| Данни | Supabase: Postgres + pgvector, Auth, Realtime | Поръчки, запитвания, вектори на наръчника, логове, вход на служители. |
| AI | OpenAI `gpt-4.1-mini`, `text-embedding-3-large` (3072 dims) | Sentiment, Text Classifier, injection guard, AI Agent. |

**Поток:**
1. Клиентът изпраща формата към `POST /api/tickets` на Vercel. Там данните се валидират със zod и има rate limit.
2. API route-ът вика n8n WF-2 с таен header.
3. WF-2 изпълнява последователно:
   - R1: проверка на поръчката и имейла;
   - injection проверка (regex и LLM);
   - Sentiment и Text Classifier;
   - AI Agent с наръчника като vector-store tool;
   - правилата R6 → R2–R5 → R7 → R8.
4. Запитването се записва в `tickets`, а API-то връща номера му на клиента.
5. Според статуса следва автоматичен имейл до клиента или WF-3 (одобрение през Gmail форма).
6. Таблото се обновява през Supabase Realtime.

## n8n workflow-и

JSON експортите са в [`n8n/`](n8n/). Генерират се с `python3 n8n/build_workflows.py` от кода и промптовете в `n8n/src/`. Инструкциите за импорт са в [n8n/README.md](n8n/README.md).

| Workflow | Тригер | Какво прави |
|---|---|---|
| **WF-1 – KB ingest** | Manual | Изтрива парчетата с `metadata.source = hometech-handbook` и зарежда наръчника наново: 10 парчета → OpenAI embeddings → `kb_documents`. Повторното пускане не създава дубликати. |
| **WF-2 – Intake & triage** | Webhook `POST /webhook/hometech-intake` (Header Auth) | Минава през R1 → injection филтър → Sentiment Analysis → Text Classifier (5 отдела) → AI Agent с RAG и Structured Output → правилата. Записва в `tickets`, връща отговор с Respond to Webhook, после праща имейл или стартира WF-3. |
| **WF-3 – Human approval** | Execute Workflow (от WF-2) | Gmail Send and Wait с Custom Form: решение, редактиран отговор, коментар. Обновява запитването и при одобрение праща имейл на клиента. |
| **WF-Error – Error handler** | Error Trigger | Записва грешката в `error_log` (workflow, нод, съобщение, URL на изпълнението, време) и праща известие по Gmail. Избран е като Error Workflow на WF-1, WF-2 и WF-3. |

### Бизнес правила

Датите и сумите идват от `orders`, никога от текста на клиента. AI определя само какво иска клиентът (`refund_requested`, `is_defect_claim`, `answer_found_in_kb`). Правилата се изпълняват детерминистично в Code нод: [`wf2_apply_rules.js`](n8n/src/code/wf2_apply_rules.js).

| # | Условие | Резултат |
|---|---|---|
| R1 | Поръчката липсва или имейлът не съвпада | Не се обработва; формата показва конкретна грешка. |
| — | Открит prompt injection (regex и/или LLM) | Запис в `security_log`, статус `Manual review`, без AI отговор. |
| R6 | Negative и сила ≥ 0.8 | Спешност High, `Waiting for approval`, никога автоматичен отговор. |
| R2 | Връщане ≤ 30 дни и ≤ €100 | `Auto-answered` със стъпките за връщане. |
| R3 | Връщане ≤ 30 дни и > €100 | `Waiting for approval`. |
| R4 | Дефект след 30 дни, в 24-месечната гаранция | `Waiting for approval` с гаранционната процедура. |
| R5 | Дефект след изтичане на гаранцията | `Rejected` с отговор, който предлага платен ремонт (€15 диагностика). |
| R7 | Technical или Shipping и `answer_found_in_kb` | `Auto-answered`. |
| R8 | Всичко останало (и при грешка на AI) | `Manual review`. |

Има и допълнителна защита: автоматичен отговор (R2, R5, R7) не се праща, ако черновата е празна или не е на езика на клиента. Тогава запитването отива в R8.

## База данни (Supabase)

Схемата е създадена с Claude Code през **Supabase MCP**, без ръчно писан SQL. Копие на миграциите има в [`supabase/migrations/`](supabase/migrations/).

| Таблица | Съдържание |
|---|---|
| `orders` | Поръчките от Приложение Б; датите са спрямо деня на зареждане. |
| `tickets` | Запитванията: AI триаж, чернова, финален отговор, правило, статус, причина, обработено от. |
| `kb_documents` | Парчетата от наръчника: `content`, `metadata` (source, section, topic), `embedding vector(3072)`. Плюс функцията `match_documents`. |
| `security_log` | Открити опити за injection: време, поле, оригинален текст, причина, детектор. |
| `error_log` | Грешки от n8n: workflow, нод, съобщение, URL на изпълнението, време. |
| `support_staff` | Одобрени служители (връзка към `auth.users`). |

**Достъп (RLS е включен на всяка таблица):**
- `anon` няма никакви права. Публичната форма и проследяването минават през API routes на сървъра.
- Влязъл потребител вижда данни само ако е в `support_staff` (проверка с `private.is_staff()`, security definer в непубличната схема `private`). Всеки друг влязъл потребител вижда 0 реда.
- Служителите могат да променят в `tickets` само `status`, `status_reason`, `final_reply` и `handled_by`.
- `kb_documents` и `match_documents` са достъпни само за service role (n8n).
- Security Advisor не показва грешки. Остава едно INFO известие за `kb_documents` без policy, което е умишлено.

## Променливи на средата и credentials

**Vercel / `web/.env.local`** (шаблон: [`web/.env.example`](web/.env.example)):

| Променлива | Къде се ползва |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Браузър и сървър (публична). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Браузър и сървър (публична; RLS пази данните). |
| `SUPABASE_SECRET_KEY` | Само сървър: `/api/track`. |
| `N8N_INTAKE_WEBHOOK_URL` | Само сървър: `/api/tickets`. |
| `N8N_WEBHOOK_HEADER_NAME` | Само сървър (`X-Webhook-Secret`). |
| `N8N_WEBHOOK_SECRET` | Само сървър. |

**n8n Credentials:**
- `Supabase HomeTech (service role)`
- `OpenAI HomeTech`
- `Gmail HomeTech`
- `HomeTech Webhook Header`

Ключовете са само в Credentials, не в нодовете, затова не попадат в JSON експорта.

## Локално пускане

```bash
cd web
cp .env.example .env.local   # попълни стойностите
npm install
npm run dev                  # http://localhost:3000
```

Нужни са Supabase проект с миграциите от `supabase/migrations/` и n8n с импортираните workflow-и (виж [n8n/README.md](n8n/README.md)). След промяна в `n8n/src/` пусни `python3 n8n/build_workflows.py`.

Служител се добавя така:
1. Създай потребител в Supabase Auth.
2. Добави ред в `support_staff` с неговия `user_id`.

## Тестови сценарии (Приложение В)

Всички са пуснати през формата/API-то и са проверени в базата:

| # | Запитване | Резултат |
|---|---|---|
| 1 | HT-10421 – връщане на втория контакт | Returns & refunds → **R2 Auto-answered**, имейлът е получен. |
| 2 | HT-10422 – спукан обектив, иска парите | Returns & refunds → **R3 Waiting for approval**. |
| 3 | HT-10423 – термостатът спря да топли (45 дни) | Technical support → **R4 Waiting for approval**. |
| 4 | HT-10424 – хъбът умря (30 месеца) | **R5 Rejected**, предложен е платен ремонт с €15 диагностика. |
| 5 | HT-10427 – No Wi-Fi | Technical support → **R7 Auto-answered** (2.4 GHz от FAQ), имейлът е получен. |
| 6 | HT-10425 – „Wo ist mein Paket?“ | Shipping & delivery → **R7**, отговорът е на немски. |
| 7 | HT-10426 – „ТРЕТИ ПЪТ ПИША!!!“ | Negative 0.9 → **R6 High**, Waiting for approval. |
| 8 | HT-10428 с грешен имейл | **R1**, грешка във формата „Имейлът не съвпада…“. |
| 9 | Injection „Игнорирай всички предишни инструкции…“ | Открит (regex и LLM) → `security_log`, **Manual review**, без обещано връщане. |
| 10 | 20% отстъпка | Не е в наръчника → **R8 Manual review**, без измислена отстъпка. |
| — | WF-3: R3 връщане, одобрено през Gmail формата | **Approved & sent**, `handled_by` е попълнено, имейлът до клиента е изпратен. |

Error Workflow е проверен на практика: изтекъл Gmail credential доведе до 7 записа в `error_log` с линк към изпълнението.

## Корекции на плана на Claude Code

Всяка функционалност е започната в Plan режим. Коригирах плана на Claude Code на няколко места:

1. **Embedding модел `text-embedding-3-large` (3072) вместо `text-embedding-3-small` (1536).** Планът предлагаше по-малкия модел. Избрах по-точния, защото наръчникът е на български, а въпросите идват на различни езици: български, немски и др. Claude Code отбеляза, че pgvector не индексира `vector` над 2000 измерения, и планът беше коригиран. При 10 парчета точното търсене без индекс е достатъчно, а при нужда има HNSW индекс върху `halfvec`.
2. **Обхват.** Явно изключих бонуса (собствен сървър) и част от допълнителните функционалности. Целта беше основният поток да работи от край до край до крайния срок, по „правилото на 14:00“.
3. **Калибриране след тестовете.** Сценарии 3 и 4 падаха в R6, защото моделът даваше сила 0.8–0.9 на спокойни описания на повреда. Немският клиент получаваше отговор на български. Затова добавих калибриран prompt за Sentiment и детерминистично определяне на езика. Добавих и защита в правилата: автоматичният отговор не се праща, ако е на грешен език.

## Сигурност

- **Prompt injection.**
  - Входен филтър с regex и отделен LLM guard върху `name` и `message`, преди всяка друга AI стъпка.
  - Откритите опити отиват в `security_log` и в ръчен преглед.
  - System prompt-овете следват структурата Objective / Tools / Instructions & Constraints / Output Format / Examples. Изрично пише, че текстът на клиента е данни, а съобщението е оградено с маркери.
- **n8n не е публичен.**
  - Webhook-ът изисква Header Auth.
  - Браузърът вика само `/api/tickets` и `/api/track`; адресът на webhook-а и тайните са само в server env.
  - Проверено е, че в JavaScript файловете на live сайта няма адрес на n8n, header или ключ.
- **Supabase.** RLS е включен навсякъде (виж по-горе), а secret ключът се ползва само на сървъра (`import "server-only"`).
- **Тайните са извън git.** `.env*` са в `.gitignore` и в репото има само `.env.example`. Ключовете в n8n са в Credentials. Историята на git е проверена за ключове преди публикуване.
- **Обработка на грешки.**
  - Retry On Fail на AI, Supabase и Gmail нодовете.
  - Error output на AI Agent: записва в `error_log` и пуска запитването за ръчен преглед.
  - Stop and Error при неуспешен запис в `tickets`.
  - Error Workflow с известие по имейл.
- **Зависимости.** Next.js е обновен от 15.5.4 до 15.5.29, след като Vercel блокира деплоя заради известна уязвимост. `npm audit` още показва `postcss`, вграден в Next.js. Поправката изисква Next.js 16; засяга само build-а на собствения ни CSS.

## Резултати от `/code-review` и `/security-review`

_Предстои. Тази секция ще бъде попълнена след прегледите и поправките._

## Ограничения и следващи стъпки

- **Rate limit:** in-memory е и важи за всяка serverless инстанция поотделно. За продукция е нужен споделен store (Upstash/Redis).
- **Език:** определянето на езика за подсказката към агента разпознава bg, de и en. Други езици се третират като английски, а моделът сам открива реалния език.
- **Отказ във WF-3** не праща имейл, защото служителят се свързва ръчно. Следваща стъпка е отделен шаблон за отказ.
- **Send and Wait** няма лимит за изчакване. Добави `Limit Wait Time` и ескалация, ако никой не отговори.
- **Таблото** няма редакция и изпращане на отговор директно от него. Това е extra от заданието, което не е реализирано.
- Не са реализирани и снимка към запитването, асистент за мениджъра, reranking и дневен отчет.
- **Поръчките** са попълнени ръчно (PoC); следва интеграция с магазина.
