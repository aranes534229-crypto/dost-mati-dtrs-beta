import { IncomingDocumentActivityType } from "../enums/incoming-document-activity-type.enum";
import { IncomingDocumentActivityMetadata } from "../types/incoming-document-activity.type";

export class IncomingDocumentActivityResponseDto {
  id: string;
  incoming_document_id: string;

  actor_id: string | null;
  actor_name: string | null;

  activity_type: IncomingDocumentActivityType;
  description: string;
  metadata: IncomingDocumentActivityMetadata;

  created_at: Date;
}
