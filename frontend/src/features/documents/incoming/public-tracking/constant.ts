import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Info,
  Loader,
  type LucideIcon,
} from "lucide-react";
import type {
  IncomingDocumentTrackingResponse,
  IncomingTrackingResponse,
} from "./types/incoming-document-tracking.types";

export type Tone = "info" | "warning" | "success" | "danger";

export const PROGRESS_STEPS = [
  "Submitted",
  "Received",
  "In Progress",
  "Completed",
] as const;

export interface StatusInfo {
  tone: Tone;
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  /** Index of the current step in PROGRESS_STEPS. null = no progress tracker. */
  step: number | null;
  /** True when the last step is done too (nothing left to do). */
  finished: boolean;
}

type IncomingStatus = IncomingTrackingResponse["incoming_document"]["status"];

const QUEUE_INFO: StatusInfo = {
  tone: "warning",
  icon: Clock,
  label: "Under Review",
  title: "Your document is being reviewed",
  description:
    "The office received your upload and is checking it. Check back here to see when it has been verified.",
  step: 0,
  finished: false,
};

const INVALIDATED_INFO: StatusInfo = {
  tone: "danger",
  icon: AlertTriangle,
  label: "Needs Attention",
  title: "Your document could not be accepted",
  description: "Please read the message from the office below.",
  step: null,
  finished: false,
};

const INCOMING_INFO: Record<IncomingStatus, StatusInfo> = {
  pending: {
    tone: "info",
    icon: Inbox,
    label: "Received",
    title: "Your document has been received",
    description:
      "It is logged with the office and waiting to be assigned to the concerned division.",
    step: 1,
    finished: false,
  },
  ongoing: {
    tone: "info",
    icon: Loader,
    label: "In Progress",
    title: "Your document is being processed",
    description: "The concerned division is currently working on your document.",
    step: 2,
    finished: false,
  },
  complete: {
    tone: "success",
    icon: CheckCircle2,
    label: "Completed",
    title: "Processing is complete",
    description: "The office has finished processing your document.",
    step: 3,
    finished: true,
  },
};

const FALLBACK_INFO: StatusInfo = {
  tone: "info",
  icon: Info,
  label: "Status Update",
  title: "Your document is in the system",
  description: "The office is handling your document.",
  step: null,
  finished: false,
};

export function getStatusInfo(data: IncomingDocumentTrackingResponse): StatusInfo {
  switch (data.status) {
    case "queue":
      return QUEUE_INFO;
    case "invalidated":
      return INVALIDATED_INFO;
    case "incoming":
      return INCOMING_INFO[data.incoming_document.status] ?? FALLBACK_INFO;
  }
}

/** Client-friendly label for a document status (used by the updates timeline). */
export function getStatusLabel(status: IncomingStatus): string {
  return (INCOMING_INFO[status] ?? FALLBACK_INFO).label;
}
