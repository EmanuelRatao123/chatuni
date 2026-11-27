import { z } from 'zod';

export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
export const ACCENT_COLORS = ['purple', 'violet', 'indigo', 'blue', 'fuchsia'] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isEmailIdentifier(identifier: string): boolean {
  return identifier.trim().includes('@');
}

const PRIVATE_IP_OR_LOCALHOST =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|::1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)$/i;

export function isSafeImageUrl(rawUrl: string): boolean {
  const value = rawUrl.trim();
  if (value === '') return true;
  if (value.length > 500) return false;
  if (value.startsWith('/src/assets/images/') && !value.includes('..')) {
    return /^\/src\/assets\/images\/[a-zA-Z0-9_\-.]+\.(jpg|jpeg|png|webp)$/.test(value);
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (PRIVATE_IP_OR_LOCALHOST.test(host) || host.endsWith('.local')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .refine((val) => USERNAME_REGEX.test(val), {
    message: 'Username must be 3–24 characters using lowercase letters, numbers, or underscores.',
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254, 'Email address must be 254 characters or fewer.');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be 128 characters or fewer.')
  .refine((val) => /[a-z]/.test(val) && /[A-Z]/.test(val) && /\d/.test(val), {
    message: 'Password must include uppercase, lowercase, and at least one number.',
  });

export const registerSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your email address or username.')
    .max(254, 'Identifier is too long.')
    .refine(
      (val) => {
        if (val.includes('@')) {
          return emailSchema.safeParse(val).success;
        }
        return USERNAME_REGEX.test(val.toLowerCase());
      },
      { message: 'Enter a valid email address or username (3–24 chars, letters/numbers/_).' },
    ),
  password: z.string().min(1, 'Enter your password.').max(128, 'Password is too long.'),
});

export const recoverySchema = z.object({
  email: emailSchema,
});

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name cannot be empty.')
    .max(40, 'Display name must be 40 characters or fewer.'),
  username: usernameSchema,
  bio: z
    .string()
    .trim()
    .max(280, 'Biography must be 280 characters or fewer.'),
  avatarUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, {
      message: 'Profile picture must be an HTTPS URL or a built-in Chatuni avatar preset.',
    }),
  bannerUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, {
      message: 'Banner must be an HTTPS URL or a built-in Chatuni banner preset.',
    }),
  accentColor: z.enum(ACCENT_COLORS, {
    error: 'Select a valid accent color.',
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RecoveryInput = z.infer<typeof recoverySchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : 'form';
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
