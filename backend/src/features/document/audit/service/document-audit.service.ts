import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import {
  DocumentAuditDirection,
  DocumentAuditEntity,
  DocumentAuditEvent,
} from "../entity/document-audit.entity";
import { DocumentAuditRepository } from "../repository/document-audit.repository";

export interface DocumentAuditInput {
  document_id: string | null;
  tracking_code: string;
  direction: DocumentAuditDirection;
  subject: string;
  actor_id: string | null;
}

@Injectable()
export class DocumentAuditService {
  constructor(private readonly documentAuditRepository: DocumentAuditRepository) {}

  async recordCreatedFromQueue(
    data: DocumentAuditInput,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    return this.record(data, DocumentAuditEvent.CREATED_FROM_QUEUE, manager);
  }

  async recordCreated(
    data: DocumentAuditInput,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    return this.record(data, DocumentAuditEvent.CREATED, manager);
  }

  async recordArchived(
    data: DocumentAuditInput,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    return this.record(data, DocumentAuditEvent.ARCHIVED, manager);
  }

  async recordDeleted(
    data: DocumentAuditInput,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    return this.record(data, DocumentAuditEvent.DELETED, manager);
  }

  private async record(
    data: DocumentAuditInput,
    event: DocumentAuditEvent,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    return this.documentAuditRepository.create(
      {
        document_id: data.document_id,
        tracking_code: data.tracking_code,
        direction: data.direction,
        subject: data.subject,
        actor_id: data.actor_id,
        event,
      },
      manager,
    );
  }
}
