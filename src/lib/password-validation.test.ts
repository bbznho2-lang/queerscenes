import { describe, it, expect } from "vitest";
import { validatePassword } from "./password-validation";

describe("validatePassword", () => {
  it("accepts 6+ characters with a number", () => {
    expect(validatePassword("abcde1")).toBeNull();
  });
  it("rejects passwords without a number", () => {
    expect(validatePassword("abcdefg")).not.toBeNull();
  });
  it("rejects passwords shorter than 6", () => {
    expect(validatePassword("abc12")).not.toBeNull();
  });
});
