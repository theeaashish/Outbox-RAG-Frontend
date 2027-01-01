import { z } from "zod";

export const webEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
  NEXT_PUBLIC_BALANCED_ENABLED: z
    .string()
    .optional()
    .transform((value) => value === "true"),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

let cached: WebEnv | undefined;

export const getWebEnv = (): WebEnv => {
  if (cached) return cached;
  cached = webEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_BALANCED_ENABLED: process.env.NEXT_PUBLIC_BALANCED_ENABLED,
  });
  return cached;
};
