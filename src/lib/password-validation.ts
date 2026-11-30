import { z } from "zod";

export const PASSWORD_REQUIREMENTS = "Use at least 6 characters.";

export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters.")
  .max(72, "Password must be 72 characters or fewer.");

export const validatePassword = (password: string) => {
  const result = passwordSchema.safeParse(password);
  return result.success ? null : result.error.issues[0]?.message || "Choose another password.";
};
