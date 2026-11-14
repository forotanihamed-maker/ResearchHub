/*src\lib\validation.ts  */
export const PROJECT_STATUSES = ["open", "in_progress", "completed"] as const;
export type ProjectStatus = typeof PROJECT_STATUSES[number];

// د.۱ — دسته‌بندی نوع پروژه.
export const PROJECT_TYPES = [
  "thesis",
  "internship",
  "course",
  "research",
] as const;
export type ProjectType = typeof PROJECT_TYPES[number];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  thesis: "پایان‌نامه",
  internship: "کارآموزی",
  course: "پروژه‌ی درسی",
  research: "پژوهشی",
};

export function isValidProjectType(value: unknown): value is ProjectType {
  return (
    typeof value === "string" &&
    (PROJECT_TYPES as readonly string[]).includes(value)
  );
}

export const TITLE_MIN = 3;
export const TITLE_MAX = 255;
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 5000;
export const MAX_MEMBERS_MIN = 1;
export const MAX_MEMBERS_MAX = 50;

// ه.۱ — Tasks (فضای اجرای پروژه، فاز ۱).
export const TASK_TITLE_MIN = 3;
export const TASK_TITLE_MAX = 200; // matches varchar(200) in schema
export const TASK_DESCRIPTION_MAX = 5000;

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = typeof TASK_STATUSES[number];

export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = typeof TASK_PRIORITIES[number];

export function isValidTaskStatus(value: unknown): value is TaskStatus {
  return (
    typeof value === "string" &&
    (TASK_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidTaskPriority(value: unknown): value is TaskPriority {
  return (
    typeof value === "string" &&
    (TASK_PRIORITIES as readonly string[]).includes(value)
  );
}

// ه.۲ — Milestones (فضای اجرای پروژه، فاز ۲).
export const MILESTONE_TITLE_MIN = 3;
export const MILESTONE_TITLE_MAX = 200;
export const MILESTONE_DESCRIPTION_MAX = 5000;

export const MILESTONE_STATUSES = ["pending", "reached"] as const;
export type MilestoneStatus = typeof MILESTONE_STATUSES[number];

export function isValidMilestoneStatus(
  value: unknown
): value is MilestoneStatus {
  return (
    typeof value === "string" &&
    (MILESTONE_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Parses a route param (string) into a positive integer ID.
 * Returns null if invalid.
 */
export function parseId(value: string): number | null {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

export function isValidProjectStatus(value: unknown): value is ProjectStatus {
  return (
    typeof value === "string" &&
    (PROJECT_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Trims and validates a title string.
 * Returns the cleaned string, or null if invalid.
 */
export function sanitizeTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < TITLE_MIN || trimmed.length > TITLE_MAX) return null;
  return trimmed;
}

/**
 * Trims and validates a description string.
 * Returns the cleaned string, or null if invalid.
 */
export function sanitizeDescription(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < DESCRIPTION_MIN || trimmed.length > DESCRIPTION_MAX) {
    return null;
  }
  return trimmed;
}

/**
 * Validates maxMembers is a positive integer within a sane range.
 * Returns the number, or null if invalid.
 */
export function parseMaxMembers(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < MAX_MEMBERS_MIN || n > MAX_MEMBERS_MAX) {
    return null;
  }
  return n;
}

export type DeadlineResult = { ok: true; value: Date | null } | { ok: false };

/**
 * Validates an (optional) deadline value.
 * - undefined  -> not provided, caller should leave the field untouched
 * - null / ""  -> explicit "clear the deadline"
 * - otherwise  -> must parse into a valid Date
 */
export function parseDeadline(value: unknown): DeadlineResult {
  if (value === null || value === "" || value === undefined) {
    return { ok: true, value: null };
  }
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) {
    return { ok: false };
  }
  return { ok: true, value: date };
}

// ============================================================
// User / auth validation
// ============================================================

export const DEPARTMENTS = [
  "مهندسی نرم‌افزار",
  "هوش مصنوعی",
  "شبکه‌های کامپیوتری",
  "معماری سیستم‌های کامپیوتری",
  "امنیت اطلاعات",
  "علوم داده",
] as const;
export type Department = typeof DEPARTMENTS[number];

// Keep the persisted department values unchanged; use English labels in the UI.
export const DEPARTMENT_LABELS: Record<Department, string> = {
  "مهندسی نرم‌افزار": "Software Engineering",
  "هوش مصنوعی": "Artificial Intelligence",
  "شبکه‌های کامپیوتری": "Computer Networks",
  "معماری سیستم‌های کامپیوتری": "Computer Systems Architecture",
  "امنیت اطلاعات": "Information Security",
  "علوم داده": "Data Science",
};

export function getDepartmentLabel(department: string | null | undefined): string {
  if (!department) return "";
  return DEPARTMENT_LABELS[department as Department] ?? department;
}

export function isValidDepartment(value: unknown): value is Department {
  return (
    typeof value === "string" &&
    (DEPARTMENTS as readonly string[]).includes(value)
  );
}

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
    value.length <= PASSWORD_MAX
  );
}

export const NAME_MIN = 2;
export const NAME_MAX = 100;

export function sanitizeName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) return null;
  return trimmed;
}

export type OptionalTextResult =
  | { ok: true; value: string | null }
  | { ok: false };

/**
 * Validates an optional free-text field (e.g. university, bio).
 * - undefined / null / "" / " " (whitespace only) -> no value / clear the field
 * - otherwise                                       -> trimmed string, must not exceed maxLen
 *
 * Note: for PATCH-style endpoints where "not provided" must be
 * distinguished from "explicitly cleared" so untouched fields are left
 * alone, check `value !== undefined` before calling this function.
 */
export function parseOptionalText(
  value: unknown,
  maxLen: number
): OptionalTextResult {
  if (value === undefined || value === null || value === "") {
    return { ok: true, value: null };
  }
  if (typeof value !== "string") return { ok: false };
  const trimmed = value.trim();
  if (trimmed.length > maxLen) return { ok: false };
  return { ok: true, value: trimmed.length === 0 ? null : trimmed };
}

// ============================================================
// Interests & Programming Languages
// (replaces the old free-form Skills system)
// ============================================================

// Programming languages MUST come from this fixed list — never free text.
export const PROGRAMMING_LANGUAGES = [
  "Python",
  "JavaScript",
  "TypeScript",
  "Java",
  "C",
  "C++",
  "C#",
  "Go",
  "Rust",
  "PHP",
  "Kotlin",
  "Swift",
] as const;
export type ProgrammingLanguage = typeof PROGRAMMING_LANGUAGES[number];

export const MAX_PROGRAMMING_LANGUAGES = 8;
export const MAX_INTERESTS = 8;
export const INTEREST_MIN_LEN = 2;
export const INTEREST_MAX_LEN = 60;

/**
 * Validates `programmingLanguages`: must be an array of strings, each one
 * of the fixed PROGRAMMING_LANGUAGES values, deduplicated, capped at
 * MAX_PROGRAMMING_LANGUAGES entries.
 * - undefined -> not provided, caller leaves the field untouched
 * - otherwise -> must be a valid array (possibly empty, to clear it)
 * Returns the cleaned list, or null if invalid.
 */
export function validateProgrammingLanguages(
  value: unknown
): ProgrammingLanguage[] | null {
  if (!Array.isArray(value)) return null;
  const deduped = [...new Set(value)];
  if (deduped.length > MAX_PROGRAMMING_LANGUAGES) return null;
  const allowed = PROGRAMMING_LANGUAGES as readonly string[];
  if (!deduped.every((v) => typeof v === "string" && allowed.includes(v))) {
    return null;
  }
  return deduped as ProgrammingLanguage[];
}

/**
 * Validates `interests`: an array of short free-text labels (e.g.
 * "Machine Learning", "Web Security"). Not restricted to a fixed list —
 * but trimmed, deduplicated, length-checked per item, and capped in count.
 * Returns the cleaned list, or null if invalid.
 */
export function validateInterests(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_INTERESTS) return null;

  const cleaned: string[] = [];
  for (const raw of value) {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (
      trimmed.length < INTEREST_MIN_LEN ||
      trimmed.length > INTEREST_MAX_LEN
    ) {
      return null;
    }
    cleaned.push(trimmed);
  }

  return [...new Set(cleaned)];
}

export const PROFESSOR_STATUSES = ["pending", "approved", "rejected"] as const;
export type ProfessorStatus = typeof PROFESSOR_STATUSES[number];

export function isValidProfessorStatus(
  value: unknown
): value is ProfessorStatus {
  return (
    typeof value === "string" &&
    (PROFESSOR_STATUSES as readonly string[]).includes(value)
  );
}

// ---------------------------------------------------------------------------
// ج.۴ — Project files (documents, chat attachments, deliverables)
// ---------------------------------------------------------------------------

export const FILE_CONTEXTS = ["chat", "document", "deliverable"] as const;
export type FileContext = typeof FILE_CONTEXTS[number];

export function isValidFileContext(value: unknown): value is FileContext {
  return (
    typeof value === "string" &&
    (FILE_CONTEXTS as readonly string[]).includes(value)
  );
}

// 10MB, enforced server-side (ج.۴) regardless of any client-side check.
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

// Extension -> allowed MIME types. Checked against both the filename and
// the browser-reported content type; neither is fully trustworthy alone,
// but together they rule out simple extension-swap tricks.
export const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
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
export function validateFileType(
  fileName: string,
  mimeType: string
): string | null {
  const parts = fileName.toLowerCase().split(".");
  if (parts.length < 2) return null;
  const ext = parts[parts.length - 1];

  const allowedMimes = ALLOWED_FILE_TYPES[ext];
  if (!allowedMimes) return null;

  // Some browsers/OSes send an empty or generic content type for less
  // common files; when that happens we fall back to trusting the
  // extension alone rather than rejecting a legitimate upload.
  if (mimeType && !allowedMimes.includes(mimeType)) {
    return null;
  }

  return ext;
}

/** Human-readable list of allowed extensions, e.g. for error messages. */
export const ALLOWED_FILE_EXTENSIONS_LABEL = Object.keys(ALLOWED_FILE_TYPES)
  .join(", ")
  .toUpperCase();

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;
export function isValidUsername(value: unknown): value is string {
  return typeof value === "string" && USERNAME_REGEX.test(value);
}
export const PROJECT_VISIBILITIES = ["public", "private"] as const;
export type ProjectVisibility = typeof PROJECT_VISIBILITIES[number];
export function isValidProjectVisibility(
  value: unknown
): value is ProjectVisibility {
  return value === "public" || value === "private";
}
