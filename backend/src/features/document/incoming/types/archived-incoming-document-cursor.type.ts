import { ArchivedIncomingDocumentSortOrder } from "../enums/archived-incoming-document-sort-order.enum";

export interface ArchivedIncomingDocumentCursor {
  id: string;
  sort: ArchivedIncomingDocumentSortOrder;
  sortValue: string;
}

export type ArchivedCursorOperator = "<" | ">";
