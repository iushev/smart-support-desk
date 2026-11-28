// WF-2 "Injection ticket row" (Run Once for Each Item)
// Builds the tickets row for a request flagged as prompt injection: no AI answer, Manual review.
const c = $('Injection verdict').item.json;

return {
  json: {
    order_number: c.order_number,
    customer_name: c.name,
    customer_email: c.email,
    message: c.message,
    urgency: 'Medium',
    injection_detected: true,
    refund_requested: false,
    rule_applied: 'Injection check',
    status: 'Manual review',
    status_reason: `Открит опит за prompt injection (${c.injection_detector}). Запитването не е обработено от AI. ${c.injection_reason}`,
  },
};
