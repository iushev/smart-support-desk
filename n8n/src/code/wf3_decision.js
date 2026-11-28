// WF-3 "Read decision" (Run Once for Each Item)
// Normalizes the Gmail "Send and Wait" custom-form response.
const ticket = $('When called by WF-2').item.json;
const cfg = $('Config').item.json;
const form = $json.data ?? $json;

const pick = (...keys) => {
  for (const k of keys) {
    const v = form[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
};

const decision = pick('Решение', 'decision');
const approved = /^одобр|^approve/i.test(decision);
const edited = pick('Отговор до клиента', 'reply');
const comment = pick('Коментар', 'comment');
const finalReply = edited || ticket.ai_draft_reply || '';

return {
  json: {
    id: ticket.id,
    ticket_number: ticket.ticket_number,
    customer_email: ticket.customer_email,
    approved: approved && finalReply.length > 0,
    status: approved && finalReply.length > 0 ? 'Approved & sent' : 'Rejected',
    final_reply: approved ? finalReply : null,
    handled_by: cfg.approver_email,
    status_reason: [
      ticket.status_reason,
      approved ? 'Одобрено от служител.' : 'Отказано от служител.',
      edited ? 'Отговорът е редактиран.' : null,
      comment ? `Коментар: ${comment}` : null,
      approved && !finalReply ? 'Няма текст на отговора – маркирано като отказано.' : null,
    ]
      .filter(Boolean)
      .join(' '),
  },
};
