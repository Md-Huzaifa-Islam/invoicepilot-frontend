/** Server-only settings, read at runtime so one image works anywhere. */
export const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4060';
