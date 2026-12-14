export interface IncomingDocumentAssignmentChangedEvent {
  documentId: string;
  divisionId: string | null;
  actorId: string | null;

  /**
   * Socket.IO room names whose members already receive a notification for this
   * assignment creation. These rooms are excluded from the
   * `incoming:<documentId>` room emission so their members refetch via
   * `notification:changed` instead of getting a duplicate invalidation.
   *
   * Excluding by room name (not by user id) keeps this O(1) regardless of how
   * many users are in each room, since every socket joins its role/division
   * rooms at connect time.
   */
  excludeRooms: string[];
}
