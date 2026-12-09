import { CheckCheck, type LucideIcon, Send } from "lucide-react";
import type { OutgoingDocumentStatus } from "../list/types/outgoing-document.type";

/** Where the "Back" link in the details header goes. */
export const OUTGOING_LIST_PATH = "/outgoing";

/** Route pattern for the details page. Register this in the router. */
export const OUTGOING_DETAILS_ROUTE = `${OUTGOING_LIST_PATH}/:id`;

/** Concrete URL for one document. Use this when navigating. */
export const outgoingDetailsPath = (id: string) =>
  `${OUTGOING_LIST_PATH}/${encodeURIComponent(id)}`;

export interface OutgoingWorkflowStep {
  status: OutgoingDocumentStatus;
  label: string;
  description: string;
}

/** Linear workflow, in order. Labels stay short and in sentence case. */
export const WORKFLOW_STEPS: readonly OutgoingWorkflowStep[] = [
  {
    status: "for_release",
    label: "For release",
    description: "This document is ready to be released.",
  },
  {
    status: "released",
    label: "Released",
    description: "This document has been released and is waiting to be completed.",
  },
  {
    status: "completed",
    label: "Completed",
    description: "This document has gone through the whole workflow.",
  },
];

/** Statuses a document can be moved *to* (everything except the first step). */
export type OutgoingWorkflowTarget = Exclude<OutgoingDocumentStatus, "for_release">;

export interface OutgoingWorkflowTransition {
  to: OutgoingWorkflowTarget;
  icon: LucideIcon;
  /** Label on the banner's call-to-action button. */
  actionLabel: string;
  confirmTitle: string;
  confirmDescription: string;
  /** Names the action instead of a generic "OK" / "Confirm". */
  confirmLabel: string;
  pendingLabel: string;
}

/**
 * The one forward move available from each status. `completed` has no entry,
 * so it has no action. Moves are forward-only on this page.
 */
export const WORKFLOW_TRANSITIONS: Partial<
  Record<OutgoingDocumentStatus, OutgoingWorkflowTransition>
> = {
  for_release: {
    to: "released",
    icon: Send,
    actionLabel: "Mark as released",
    confirmTitle: "Mark as released?",
    confirmDescription:
      "The status will change from For release to Released. There is no way to move it back from this page.",
    confirmLabel: "Mark as released",
    pendingLabel: "Marking as released…",
  },
  released: {
    to: "completed",
    icon: CheckCheck,
    actionLabel: "Mark as completed",
    confirmTitle: "Mark as completed?",
    confirmDescription:
      "The status will change from Released to Completed. There is no way to move it back from this page.",
    confirmLabel: "Mark as completed",
    pendingLabel: "Marking as completed…",
  },
};
