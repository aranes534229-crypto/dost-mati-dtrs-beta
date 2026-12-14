import type { QueryClient } from "@tanstack/react-query";
import type { IncomingAssignmentChangedPayload } from "../../../lib/socket/notification-socket.types";

/**
 * Query keys invalidated for an admin / super admin viewing the incoming
 * document details page. Every key is scoped to the document being viewed so
 * only that document's details page refetches.
 *
 * These mirror the exact keys used by `useIncomingDocumentDetailsPage` hooks.
 */
const adminDetailsQueryKeys = (documentId: string): readonly unknown[][] => [
  ["incoming-documents", "details", documentId],
  ["assigned-division-notice-counts", documentId],
  ["incoming-document-assignments", documentId],
  ["incoming-document", "routed-divisions", documentId],
  ["incoming-document-status-histories", documentId],
  ["incoming-document-activities", documentId],
];

/**
 * Query keys invalidated for a division member viewing the incoming document
 * details page. Every key is scoped to the document being viewed.
 *
 * These mirror the exact keys used by `useDivisionIncomingDocumentDetailsPage` hooks.
 */
const divisionDetailsQueryKeys = (documentId: string): readonly unknown[][] => [
  ["division-incoming-document-details", documentId],
  ["division-incoming-document-assignments", documentId],
  ["incoming-document-status-histories", documentId],
  ["incoming-document-activities", documentId],
];

/**
 * Invalidates the incoming document details page queries for both admin and
 * division viewers of a document.
 *
 * The `incoming:assignment-created` event is broadcast to the
 * `incoming:<documentId>` room, which every socket viewing that document's
 * details page joins (admins, super admins and division members alike).
 * Invalidating both role-specific key sets guarantees each viewer refetches
 * the queries that actually render on their page, even when no notification
 * row is addressed to them.
 */
export async function invalidateIncomingDocumentDetailsQueries(
  queryClient: QueryClient,
  payload: IncomingAssignmentChangedPayload,
): Promise<void> {
  if (!payload?.documentId) {
    return;
  }

  const { documentId } = payload;

  await Promise.all([
    ...adminDetailsQueryKeys(documentId).map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
    ...divisionDetailsQueryKeys(documentId).map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  ]);
}
