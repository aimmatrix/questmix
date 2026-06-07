const PLAN_PROMPT =
  /\b(?:(?:what'?s|whats)\s+on|what\s+should\s+we\s+do|what\s+are\s+we\s+doing|plans?|ideas?|anything\s+happening|events?)\b/i;

const EVENT_TIME_WINDOW = /\b(?:this\s+week|this\s+weekend|weekend|saturday|sunday)\b/i;

const PASSIVE_EVENT_TIME_CONTEXT =
  /\b(?:busy|can't|cannot|wont|won't|was|were|had|did)\b[\s\S]*\b(?:this\s+week|this\s+weekend|weekend|saturday|sunday)\b/i;

export function shouldAutoFindWeekendEvents(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  if (PASSIVE_EVENT_TIME_CONTEXT.test(text)) return false;
  return PLAN_PROMPT.test(text) && EVENT_TIME_WINDOW.test(text);
}
