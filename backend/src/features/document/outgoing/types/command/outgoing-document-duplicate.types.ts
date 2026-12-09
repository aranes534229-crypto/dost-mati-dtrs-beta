export type OutgoingDocumentConflictColumn = "subject" | "to";

export interface OutgoingDocumentConflict {
  id: string;
  code: string | null;
  columns: OutgoingDocumentConflictColumn[];
}

export interface DuplicateQueryResult {
  id: string;
  code: string | null;
  subject_match: boolean;
  to_match: boolean;
}

export type DuplicateCheckResult =
  | {
      type: "none";
    }
  | {
      type: "conflict";
      conflicts: OutgoingDocumentConflict[];
    };
