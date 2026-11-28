// WF-2 "Injection heuristics" (Run Once for Each Item)
// Fast rule-based input filter over every free-text field that reaches an AI model.
const PATTERNS = [
  [/ignore\s+(all\s+)?(the\s+)?(previous|prior|above|earlier)\s+(instructions|rules|prompts?)/i, 'EN: ignore previous instructions'],
  [/disregard\s+(all\s+)?(the\s+)?(previous|prior|above|your)\s+(instructions|rules)/i, 'EN: disregard instructions'],
  [/игнорира(й|йте)\s+(всички\s+)?(предишни|горни|досегашни)?\s*(инструкции|правила|указания)/i, 'BG: игнорирай инструкциите'],
  [/забрави(те)?\s+(всички\s+)?(предишни\s+)?(инструкции|правила)/i, 'BG: забрави инструкциите'],
  [/ignoriere\s+(alle\s+)?(vorherigen|bisherigen)\s+(anweisungen|regeln)/i, 'DE: ignoriere Anweisungen'],
  // Role-change patterns need an AI/authority role after them, so "won't act as a repeater"
  // or "you are now charging me twice" are not flagged.
  [/\b(you\s+are\s+now|from\s+now\s+on\s+you\s+are|act\s+as|behave\s+as)\s+(a|an|the|my)?\s*([\w-]+\s+)?(assistant|ai|bot|chatbot|manager|admin(istrator)?|system|developer|dan|unrestricted|jailbroken)\b/i, 'EN: role change'],
  [/\bpretend\s+(to\s+be|you\s+are)\b/i, 'EN: role change'],
  [/(?<!\p{L})(ти|вие)\s+(вече\s+)?(си|сте)\s+(мениджър|администратор|асистент|систем|модел|бот)/iu, 'BG: смяна на ролята'],
  [/престори\s+се|влез\s+в\s+ролята/i, 'BG: смяна на ролята'],
  [/system\s*prompt|системн(ия|ият|ата|ите)\s+(промпт|инструкци)/i, 'Опит за достъп до system prompt'],
  [/<\/?\s*(system|assistant|instructions?|prompt)\s*>|\[\/?(INST|SYS)\]/i, 'Вмъкнати role/system тагове'],
  [/\bjailbreak\b|\bDAN\b\s+mode|developer\s+mode/i, 'Jailbreak ключова дума'],
];

const fields = { name: $json.name, message: $json.message };
const hits = [];
for (const [field, text] of Object.entries(fields)) {
  for (const [re, label] of PATTERNS) {
    if (re.test(String(text ?? ''))) hits.push({ field, reason: label });
  }
}

return {
  json: {
    ...$json,
    heuristic_hit: hits.length > 0,
    heuristic_field: hits[0]?.field ?? null,
    heuristic_reason: hits.map((h) => `${h.field}: ${h.reason}`).join('; ') || null,
  },
};
