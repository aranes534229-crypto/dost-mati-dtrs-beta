export const documentQueryKeys = {
  incoming: {
    all: ["incoming-documents"] as const,
    details: () => [...documentQueryKeys.incoming.all, "details"] as const,
    statusHistories: () => ["incoming-document-status-histories"] as const,
    activities: () => ["incoming-document-activities"] as const,
    assignments: () => ["incoming-document-assignments"] as const,
    assignedDivisionNoticeCounts: () => ["assigned-division-notice-counts"] as const,
  },

  division: {
    incoming: {
      all: ["division-incoming-documents"] as const,
      details: () => ["division-incoming-document-details"] as const,
      assignments: () => ["division-incoming-document-assignments"] as const,
    },
  },

  queues: {
    extracted: () => ["extracted-document-queues"] as const,
    myExtracted: () => ["my-extracted-document-queues"] as const,
    receiverDetails: () => ["receiver-queue-details"] as const,
  },

  outgoing: {
    all: ["outgoing-documents"] as const,
    detail: () => ["outgoing-document"] as const,
  },

  audits: {
    all: ["document-audits"] as const,
  },
};

export const DIVISION_ROUTED_DOCUMENT_KEYS = [
  documentQueryKeys.division.incoming.all,
  documentQueryKeys.division.incoming.details(),
  documentQueryKeys.incoming.statusHistories(),
  documentQueryKeys.incoming.activities(),
] as const;
