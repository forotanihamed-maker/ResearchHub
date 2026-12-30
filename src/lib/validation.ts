const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX = 255;

/**
 * Trims, lowercases and validates an email address's basic shape.
 * Returns the cleaned email, or null if invalid.
 */
export function sanitizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > EMAIL_MAX) return null;
  if (!EMAIL_REGEX.test(trimmed)) return null;
  return trimmed;
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // bcrypt silently truncates beyond this

export function isValidPassword(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= PASSWORD_MIN &&
    new TextEncoder().encode(value).length <= PASSWORD_MAX
  );
}

// Extension -> allowed MIME types. Checked against both the filename and
// the browser-reported content type; neither is fully trustworthy alone,
// but together they rule out simple extension-swap tricks.
export const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  zip: ["application/zip", "application/x-zip-compressed"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
};

/**
 * Validates an uploaded file's name + declared MIME type against the
 * allow-list. Returns the lower-cased extension on success, or null if
 * the file should be rejected.
 */
export function validateFileType(fileName: string, mimeType: string): string | null {
  const parts = fileName.toLowerCase().split(".");
  if (parts.length < 2) return null;
  const ext = parts[parts.length - 1];

  const allowedMimes = ALLOWED_FILE_TYPES[ext];
  if (!Array.isArray(allowedMimes)) return null;

  // Accept an absent MIME type only when the extension is allowed.
  if (mimeType && !allowedMimes.includes(mimeType)) {
    return null;
  }

  return ext;
}
