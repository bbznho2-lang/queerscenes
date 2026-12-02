export const CANCELLATION_REASONS = [
  { id: "price_too_high", label: "The subscription price is too high." },
  { id: "not_using_enough", label: "I don't use the platform often enough." },
  { id: "missing_interests", label: "There aren't enough series and movies I'm interested in." },
  { id: "few_updates", label: "There are too few content updates." },
  { id: "subtitle_issues", label: "I'm having problems with subtitles or translations." },
  { id: "technical_issues", label: "I'm having technical or playback problems." },
  { id: "watched_everything", label: "I've already watched the content I was interested in." },
  { id: "financial_difficulties", label: "I'm going through financial difficulties." },
  { id: "other", label: "Another reason (tell us which)." },
] as const;

export const OTHER_CANCELLATION_REASON = "other";

export function validateCancellationSurvey(selectedReasons: string[], otherReason: string): string | null {
  if (selectedReasons.length === 0) return "Select at least one option.";
  if (selectedReasons.includes(OTHER_CANCELLATION_REASON) && !otherReason.trim()) {
    return "Tell us the other reason.";
  }
  return null;
}

export function getCancellationReasonLabels(reasonIds: unknown): string[] {
  if (!Array.isArray(reasonIds)) return [];
  const labels = new Map<string, string>(CANCELLATION_REASONS.map((reason) => [reason.id, reason.label]));
  return reasonIds.flatMap((id) => {
    const label = typeof id === "string" ? labels.get(id) : undefined;
    return label ? [label] : [];
  });
}
