// WF-2 "AI fallback" (Run Once for Each Item)
// Reached from the AI Agent error output (invalid JSON / timeout / model down) after the error
// is written to error_log. The rules then send the ticket to Manual review (or R6 if applicable).
return {
  json: {
    ai_failed: true,
    output: {},
  },
};
