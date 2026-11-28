// WF-2 "Build context" (Run Once for Each Item)
// Input: the order row from Supabase. Combines it with the normalized form input
// and computes the policy facts from the DATABASE values (never from customer text).
const input = $('Normalize input').item.json;
const order = $json;

const TZ = 'Europe/Sofia';
const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
const toUTC = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

const today = toUTC(todayStr);
const purchase = toUTC(order.purchase_date);
const p = new Date(purchase);
const t = new Date(today);

const daysSince = Math.round((today - purchase) / 86400000);
const monthsSince =
  (t.getUTCFullYear() - p.getUTCFullYear()) * 12 +
  (t.getUTCMonth() - p.getUTCMonth()) -
  (t.getUTCDate() < p.getUTCDate() ? 1 : 0);
const warrantyEnd = Date.UTC(p.getUTCFullYear(), p.getUTCMonth() + 24, p.getUTCDate());

// Deterministic reply-language hint so the agent does not default to the handbook's Bulgarian.
const msg = String(input.message);
const letters = msg.match(/\p{L}/gu) ?? [];
const cyr = letters.filter((ch) => /\p{Script=Cyrillic}/u.test(ch)).length;
let replyLanguage = 'en';
if (letters.length && cyr / letters.length > 0.5) {
  // Cyrillic is not always Bulgarian: letters that Bulgarian does not use identify the others.
  if (/[ыэё]/i.test(msg)) replyLanguage = 'ru';
  else if (/[іїєґ]/i.test(msg)) replyLanguage = 'uk';
  else if (/[ђјљњћџ]/i.test(msg)) replyLanguage = 'sr';
  else replyLanguage = 'bg';
} else if (/[äöüß]|\b(ich|ist|mein|meine|nicht|und|wo|warum|bitte|paket|danke)\b/i.test(msg)) {
  replyLanguage = 'de';
}
const LANGUAGE_NAMES = { bg: 'Bulgarian', ru: 'Russian', uk: 'Ukrainian', sr: 'Serbian', de: 'German', en: 'English' };

return {
  json: {
    reply_language: replyLanguage,
    reply_language_name: LANGUAGE_NAMES[replyLanguage],
    name: input.name,
    first_name: String(input.name).trim().split(/\s+/)[0],
    email: input.email,
    order_number: input.order_number,
    message: input.message,
    order: {
      order_number: order.order_number,
      customer_name: order.customer_name,
      product: order.product,
      purchase_date: String(order.purchase_date).slice(0, 10),
      amount_eur: Number(order.amount_eur),
      delivery_status: order.delivery_status,
    },
    today: todayStr,
    days_since_purchase: daysSince,
    months_since_purchase: monthsSince,
    within_return_window: daysSince <= 30,
    within_warranty: today <= warrantyEnd,
    warranty_end: new Date(warrantyEnd).toISOString().slice(0, 10),
  },
};
