import { z } from "zod";

export const PASSWORD_REQUIREMENTS = "Use at least 6 characters, including a number. Avoid common passwords like 123456.";

export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters.")
  .max(72, "Password must be 72 characters or fewer.")
  .regex(/[0-9]/, "Password must include a number.");

export const validatePassword = (password: string) => {
  const result = passwordSchema.safeParse(password);
  return result.success ? null : result.error.issues[0]?.message || "Choose another password.";
};
