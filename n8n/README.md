# n8n workflow-и

| Файл | Име | Тригер | Какво прави |
|---|---|---|---|
| `WF-1_kb_ingest.json` | HomeTech WF-1 – KB ingest | Manual | Изтрива парчетата с `source = hometech-handbook` и зарежда наново наръчника. Наръчникът се разделя на 10 парчета, които минават през OpenAI `text-embedding-3-large` и се записват в `kb_documents`. |
| `WF-2_intake_triage.json` | HomeTech WF-2 – Intake & triage | Webhook `POST /webhook/hometech-intake` (Header Auth) | Минава през тези стъпки: R1 → injection филтър (regex + LLM guard) → Sentiment → Text Classifier → AI Agent с RAG → правила R6/R2–R5/R7/R8. След това записва в `tickets`, отговаря на API-то, праща имейл или стартира WF-3. |
| `WF-3_human_approval.json` | HomeTech WF-3 – Human approval | Execute Workflow (от WF-2) | Праща Gmail Send and Wait с форма (решение, редактиран отговор, коментар). После обновява запитването и при одобрение праща имейл на клиента. |
| `WF-Error_handler.json` | HomeTech WF-Error – Error handler | Error Trigger | Записва грешката в `error_log` и праща известие по Gmail. |

JSON файловете са **експорти от n8n**, тоест актуалното състояние на workflow-ите. В `src/` са кодът на Code нодовете, промптовете и наръчникът като отделни файлове за четене.

Първата версия е генерирана с `python3 n8n/build_workflows.py`. **Не го пускай върху тези файлове:** ще замени експортите с версия без доработките, направени в n8n. При промяна редактирай workflow-а в n8n и го експортирай наново тук.

## Credentials (имената в експортите)
| Име | Тип | Стойност |
|---|---|---|
| `Supabase account` | Supabase API | Host `https://ohzrupodwjhcnamoqpcg.supabase.co` + secret (service role) ключ |
| `OpenAI account` | OpenAI | API ключ |
| `Gmail account` | Gmail OAuth2 | Gmail акаунтът, от който тръгват имейлите |
| `Header Auth account` | Header Auth | Name `X-Webhook-Secret`, Value = `N8N_WEBHOOK_SECRET` от Vercel |

Ключовете стоят само в Credentials, не в нодовете, затова не попадат в експорта.

## Импорт – по ред
1. Импортирай **WF-Error**. В нода **Config** смени `notify_email`.
2. Импортирай **WF-3**. В нода **Config** смени `approver_email`.
3. Импортирай **WF-2**:
   - в **Start approval (WF-3)** избери WF-3;
   - в **Log AI error** смени `https://n8n.example.com` с адреса на твоя n8n.
4. Импортирай **WF-1** и го пусни веднъж. Провери, че в `kb_documents` има 10 реда. При повторно пускане пак трябва да са 10.
5. В **Settings → Error workflow** на WF-1, WF-2 и WF-3 избери *HomeTech WF-Error – Error handler*.
6. Активирай WF-2 и WF-3. Production URL-ът на webhook-а е `https://<n8n>/webhook/hometech-intake`. Сложи го във Vercel като `N8N_INTAKE_WEBHOOK_URL`.
7. Отвори всеки нод с предупреждение и избери credential-а, ако n8n не го е закачил автоматично по име.

## Договор с фронтенда
- Заявка: `{ name, email, order_number, message }`.
- Успех: `200 { ok: true, ticket_number, urgency }`.
- Грешки:
  - `400 { ok:false, code:"INVALID_INPUT" }`;
  - `422 { ok:false, code:"ORDER_NOT_FOUND" | "EMAIL_MISMATCH" }`.

## Обработка на грешки
- **Retry On Fail** (3 опита, 3 s) е включен на AI нодовете, Supabase и Gmail.
- **AI Agent** има *Continue (using error output)*. При невалиден JSON, timeout или недостъпен модел грешката се записва в `error_log`, а запитването отива в `Manual review` (R8).
- **Injection guard (LLM)** има *Continue*. Ако падне, решава само regex филтърът.
- **Save ticket** има error output към **Stop and Error**. Съобщението е „Неуспешен запис на запитването в Supabase“ и задейства Error Workflow.

## Бележки
- Прагът за R6 е `sentiment_strength ≥ 0.8` при Negative (`NEGATIVE_STRENGTH_THRESHOLD` в `src/code/wf2_apply_rules.js`).
- R5 (`Rejected`) също праща автоматичен имейл: AI черновата обяснява изтеклата гаранция и платения ремонт. Отказ във WF-3 не праща имейл, защото служителят се свързва с клиента ръчно.
- Версиите на нодовете (`typeVersion`) са за актуален n8n 1.x/2.x. Ако при импорт някой нод е маркиран като неизвестен, създай го наново със същите настройки.
