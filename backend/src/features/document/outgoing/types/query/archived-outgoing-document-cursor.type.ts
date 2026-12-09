import { ArchivedOutgoingDocumentSortOrder } from "../../enums/archived-outgoing-document-sort-order.enum";

export type ArchivedOutgoingDocumentCursor = {
  id: string;
  sort: ArchivedOutgoingDocumentSortOrder;
  sortValue: string;
};

export type ArchivedCursorOperator = "<" | ">";
