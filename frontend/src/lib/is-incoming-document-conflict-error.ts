import { isAxiosError } from "axios";

export const INCOMING_DOCUMENT_CONFLICT_CODE = "INCOMING_DOCUMENT_DUPLICATE_CONFLICT";

export type IncomingDocumentConflictColumn = "subject" | "document_from";

export interface IncomingDocumentConflict {
  id: string;
  /** Tracking code of the existing document (null if it has none yet). */
  code: string | null;
  columns: IncomingDocumentConflictColumn[];
}

interface ConflictBody {
  code?: string;
  message?: string;
  conflicts?: unknown;
}

/** True only for the backend's duplicate 409, not for any other 409. */
export function isIncomingDocumentConflictError(error: unknown): boolean {
  if (!isAxiosError<ConflictBody>(error)) return false;
  return (
    error.response?.status === 409 &&
    error.response.data?.code === INCOMING_DOCUMENT_CONFLICT_CODE
  );
}

const isColumn = (value: unknown): value is IncomingDocumentConflictColumn =>
  value === "subject" || value === "document_from";

/** The existing records from the 409 body; malformed entries are dropped. */
export function getIncomingDocumentConflicts(error: unknown): IncomingDocumentConflict[] {
  if (!isIncomingDocumentConflictError(error)) return [];

  const raw = (error as { response?: { data?: ConflictBody } }).response?.data?.conflicts;
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((item): IncomingDocumentConflict[] => {
    if (!item || typeof item !== "object") return [];
    const { id, code, columns } = item as Record<string, unknown>;
    if (typeof id !== "string") return [];

    return [
      {
        id,
        code: typeof code === "string" && code.length > 0 ? code : null,
        columns: Array.isArray(columns) ? columns.filter(isColumn) : [],
      },
    ];
  });
}
