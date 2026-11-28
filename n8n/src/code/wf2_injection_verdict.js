// WF-2 "Injection verdict" (Run Once for Each Item)
// Combines the regex filter with the LLM guard. If the LLM guard failed (error output),
// the heuristic result alone decides.
const ctx = $('Injection heuristics').item.json;
const llm = $json.output ?? {};
const llmHit = llm.is_injection === true;

const reasons = [];
if (ctx.heuristic_hit) reasons.push(`Регулярни изрази → ${ctx.heuristic_reason}`);
if (llmHit) reasons.push(`AI проверка → ${llm.reason ?? 'открит опит за вмъкване на инструкции'}`);

return {
  json: {
    ...ctx,
    injection_detected: ctx.heuristic_hit || llmHit,
    injection_field: ctx.heuristic_field ?? (llmHit ? llm.field ?? 'message' : null),
    injection_reason: reasons.join(' | ') || null,
    injection_detector: [ctx.heuristic_hit && 'regex', llmHit && 'llm'].filter(Boolean).join('+') || null,
  },
};
