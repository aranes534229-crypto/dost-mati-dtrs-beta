export type IncomingDocumentConflictColumn = "subject" | "document_from";

export interface IncomingDocumentConflict {
  id: string;
  code: string | null;
  columns: IncomingDocumentConflictColumn[];
}

export interface DuplicateQueryResult {
  id: string;
  code: string | null;
  subject_match: boolean;
  document_from_match: boolean;
}

export type DuplicateCheckResult =
  | {
      type: "none";
    }
  | {
      type: "conflict";
      conflicts: IncomingDocumentConflict[];
    };
