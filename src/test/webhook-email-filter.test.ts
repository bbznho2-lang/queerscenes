import { describe, expect, it } from "vitest";
import { literalEmailPattern } from "../../supabase/functions/stripe-webhook/email-filter";

describe("literal billing email matching", () => {
  it("keeps normal and mixed-case emails case-insensitive", () => {
    expect(literalEmailPattern(" Buyer@Example.COM ")).toBe("buyer@example.com");
  });
  it("cannot redirect referral credit through underscore wildcards", () => {
    expect(literalEmailPattern("buyer_name@example.com")).toBe("buyer\\_name@example.com");
  });
  it("cannot claim other customers' purchases through percent wildcards", () => {
    expect(literalEmailPattern("buyer%name@example.com")).toBe("buyer\\%name@example.com");
  });
  it("escapes literal backslashes before profile access matching", () => {
    expect(literalEmailPattern("buyer\\_name@example.com")).toBe("buyer\\\\\\_name@example.com");
  });
});