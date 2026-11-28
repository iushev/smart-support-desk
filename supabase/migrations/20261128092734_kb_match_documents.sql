-- Similarity search used by the n8n Supabase Vector Store node
create function public.match_documents(
  query_embedding extensions.vector(3072),
  match_count int default null,
  filter jsonb default '{}'::jsonb
)
returns table (id bigint, content text, metadata jsonb, similarity float)
language sql
stable
set search_path = ''
as $$
  select
    d.id,
    d.content,
    d.metadata,
    1 - (d.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.kb_documents d
  where d.metadata @> filter
  order by d.embedding operator(extensions.<=>) query_embedding
  limit match_count;
$$;

revoke execute on function public.match_documents(extensions.vector, int, jsonb) from public, anon, authenticated;
grant execute on function public.match_documents(extensions.vector, int, jsonb) to service_role;
