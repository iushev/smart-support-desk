-- Least-privilege grants (runs after the schema and the Better Auth tables).

-- Next.js app
grant select on orders, tickets, security_log, error_log to app_user;
grant update (status, status_reason, final_reply, handled_by) on tickets to app_user;
grant select, insert, update, delete on "user", "session", "account", "verification" to app_user;

-- n8n workflows
grant select on orders to n8n_app;
grant select, insert, update on tickets to n8n_app;
grant usage on sequence ticket_number_seq to n8n_app;
grant insert, select on security_log, error_log to n8n_app;
-- knowledge base: n8n_app owns the `kb` schema and finds kb_documents first on its search_path
alter schema kb owner to n8n_app;
alter table kb.kb_documents owner to n8n_app;
alter role n8n_app set search_path = kb, public;
