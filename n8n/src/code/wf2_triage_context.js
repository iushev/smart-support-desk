// WF-2 "Triage context" (Run Once for Each Item)
// Collects order facts + sentiment (from the Sentiment Analysis node) + department (from the Set nodes).
const ctx = $('Injection verdict').item.json;
const s = $json.sentimentAnalysis ?? {};

const unit = (v) => (v == null || Number.isNaN(Number(v)) ? null : Math.min(1, Math.max(0, Math.round(Number(v) * 1000) / 1000)));
const cat = String(s.category ?? '').trim().toLowerCase();
const category = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative' }[cat] ?? null;

return {
  json: {
    ...ctx,
    department: $json.department ?? 'Other',
    sentiment: { category, strength: unit(s.strength), confidence: unit(s.confidence) },
  },
};
