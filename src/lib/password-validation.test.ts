import { describe, it, expect } from "vitest";
import { validatePassword } from "./password-validation";

describe("validatePassword", () => {
  it("accepts simple passwords of 6+ characters", () => {
    expect(validatePassword("abcdef")).toBeNull();
  });
  it("rejects passwords shorter than 6", () => {
    expect(validatePassword("abc12")).not.toBeNull();
  });
});
