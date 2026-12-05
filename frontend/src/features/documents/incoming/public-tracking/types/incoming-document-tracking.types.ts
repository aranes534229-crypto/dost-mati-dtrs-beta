import type { ExtractedDocumentQueueStatus } from "../../../extracted-queue-receiver/types/extracted-queue-receiver-types";
import type { IncomingDocumentStatus } from "../../types/incoming-document.type";

export interface TrackingDocumentFile {
  id: string;
  file_name: string;
}

export interface TrackingApprovedDocumentFile extends TrackingDocumentFile {
  code: string | null;
}

export interface TrackingQueue {
  id: string;
  status: ExtractedDocumentQueueStatus;
  created_at: string;
}

export interface TrackingInvalidationResponse {
  response: string;
  created_at: string;
}

export interface TrackingStatusHistory {
  status_from: IncomingDocumentStatus;
  status_to: IncomingDocumentStatus;
  remarks: string | null;
  created_at: string;
}

export interface TrackingIncomingDocument {
  id: string;
  subject: string;
  document_from: string;
  recipient: string;
  date_received: string;
  status: IncomingDocumentStatus;
  updated_at: string;
}

export interface QueueTrackingResponse {
  status: "queue";
  document_file: TrackingDocumentFile;
  queue: TrackingQueue;
}

export interface InvalidatedTrackingResponse {
  status: "invalidated";
  document_file: TrackingDocumentFile;
  invalidation_response: TrackingInvalidationResponse | null;
}

export interface IncomingTrackingResponse {
  status: "incoming";
  document_file: TrackingApprovedDocumentFile;
  incoming_document: TrackingIncomingDocument;
  first_status_history: TrackingStatusHistory | null;
}

export type IncomingDocumentTrackingResponse =
  | QueueTrackingResponse
  | InvalidatedTrackingResponse
  | IncomingTrackingResponse;
