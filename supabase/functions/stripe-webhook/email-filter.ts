// Keep legacy case-insensitive matching without treating email characters as patterns.
export function literalEmailPattern(email: string): string {
  return email.trim().toLowerCase().replace(/[\\%_]/g, "\\$&");
}