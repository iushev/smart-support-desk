// WF-2 "Apply rules" (Run Once for Each Item)
// Deterministic support policy. Order: R6 -> R2..R5 -> R7 -> R8 (R1 and the injection check run earlier).
// Dates and amounts come from the orders table (ctx.order / computed facts), never from the message.
// The AI only says WHAT the customer wants (refund_requested, is_defect_claim, answer_found_in_kb).
const ctx = $('Triage context').item.json;
const aiFailed = $json.ai_failed === true;
const ai = $json.output ?? {};

const NEGATIVE_STRENGTH_THRESHOLD = 0.8;
const RETURN_WINDOW_DAYS = 30;
const AUTO_REFUND_LIMIT_EUR = 100;
const KB_AUTO_DEPARTMENTS = ['Technical support', 'Shipping & delivery'];

const days = ctx.days_since_purchase;
const amount = ctx.order.amount_eur;
const s = ctx.sentiment ?? {};
const refund = ai.refund_requested === true;
const defect = ai.is_defect_claim === true;
const kb = ai.answer_found_in_kb === true;
const eur = (v) => `€${Number(v).toFixed(2)}`;

let rule;
let status;
let reason;

if (s.category === 'Negative' && (s.strength ?? 0) >= NEGATIVE_STRENGTH_THRESHOLD) {
  rule = 'R6';
  status = 'Waiting for approval';
  reason = `Силно негативно настроение (сила ${s.strength}) – спешност High, без автоматичен отговор.`;
} else if (refund && days <= RETURN_WINDOW_DAYS && amount <= AUTO_REFUND_LIMIT_EUR) {
  rule = 'R2';
  status = 'Auto-answered';
  reason = `Връщане до ${RETURN_WINDOW_DAYS} дни (${days} дни) и сума ${eur(amount)} ≤ ${eur(AUTO_REFUND_LIMIT_EUR)} – одобрено автоматично.`;
} else if (refund && days <= RETURN_WINDOW_DAYS) {
  rule = 'R3';
  status = 'Waiting for approval';
  reason = `Връщане до ${RETURN_WINDOW_DAYS} дни (${days} дни), но сума ${eur(amount)} > ${eur(AUTO_REFUND_LIMIT_EUR)} – нужно е одобрение.`;
} else if (defect && days > RETURN_WINDOW_DAYS && ctx.within_warranty) {
  rule = 'R4';
  status = 'Waiting for approval';
  reason = `Дефект след ${RETURN_WINDOW_DAYS} дни (${days} дни), в рамките на 24-месечната гаранция (до ${ctx.warranty_end}) – гаранционна процедура, нужно е одобрение.`;
} else if (defect && !ctx.within_warranty) {
  rule = 'R5';
  status = 'Rejected';
  reason = `Гаранцията е изтекла на ${ctx.warranty_end} (${ctx.months_since_purchase} месеца от покупката) – предлага се платен ремонт.`;
} else if (!aiFailed && KB_AUTO_DEPARTMENTS.includes(ctx.department) && kb) {
  rule = 'R7';
  status = 'Auto-answered';
  reason = `${ctx.department}: отговорът е намерен в наръчника.`;
} else {
  rule = 'R8';
  status = 'Manual review';
  reason = aiFailed
    ? 'AI стъпката не върна валиден отговор (вижте error_log) – нужен е служител.'
    : !kb
      ? 'Отговорът не е в наръчника – нужен е служител.'
      : `Отдел ${ctx.department} не се отговаря автоматично – нужен е служител.`;
}

// Never auto-send an empty reply or a reply in the wrong language.
const draft = typeof ai.draft_reply === 'string' ? ai.draft_reply.trim() : '';
const draftLetters = draft.match(/\p{L}/gu) ?? [];
const draftCyrRatio = draftLetters.length
  ? draftLetters.filter((ch) => /\p{Script=Cyrillic}/u.test(ch)).length / draftLetters.length
  : 0;
const CYRILLIC_LANGS = { bg: null, ru: /[ыэё]/i, uk: /[іїє]/i, sr: /[ђјљњћџ]/i };
let wrongLanguage;
if (ctx.reply_language in CYRILLIC_LANGS) {
  const marker = CYRILLIC_LANGS[ctx.reply_language];
  wrongLanguage =
    draftCyrRatio < 0.5 ||
    (marker ? !marker.test(draft) : /[ыэёіїєђјљњћџ]/i.test(draft)); // e.g. a Bulgarian draft for a Russian message
} else {
  wrongLanguage = draftCyrRatio > 0.2;
}
if (status === 'Auto-answered' || status === 'Rejected') {
  const problem = !draft ? 'AI черновата е празна' : wrongLanguage ? `AI черновата не е на езика на клиента (${ctx.reply_language})` : null;
  if (problem) {
    reason = `${rule} изисква автоматичен отговор, но ${problem} – ${reason}`;
    rule = 'R8';
    status = 'Manual review';
  }
}

const urgency = rule === 'R6' ? 'High' : s.category === 'Negative' || refund || defect ? 'Medium' : 'Low';
const sendsReply = status === 'Auto-answered' || status === 'Rejected';

return {
  json: {
    order_number: ctx.order_number,
    customer_name: ctx.name,
    customer_email: ctx.email,
    message: ctx.message,
    language: typeof ai.language === 'string' ? ai.language.slice(0, 10) : ctx.reply_language,
    department: ctx.department,
    sentiment: s.category ?? null,
    sentiment_strength: s.strength ?? null,
    sentiment_confidence: s.confidence ?? null,
    urgency,
    ai_summary: ai.summary ?? null,
    ai_draft_reply: draft || null,
    final_reply: sendsReply ? draft : null,
    answer_found_in_kb: aiFailed ? null : kb,
    refund_requested: refund,
    refund_amount: refund ? amount : null,
    injection_detected: false,
    rule_applied: rule,
    status,
    status_reason: reason,
  },
};
