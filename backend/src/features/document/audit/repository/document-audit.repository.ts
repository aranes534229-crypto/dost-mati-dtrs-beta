import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { DocumentAuditEntity } from "../entity/document-audit.entity";

@Injectable()
export class DocumentAuditRepository {
  constructor(
    @InjectRepository(DocumentAuditEntity)
    private readonly repository: Repository<DocumentAuditEntity>,
  ) {}

  async create(
    data: Partial<DocumentAuditEntity>,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    const repository = manager?.getRepository(DocumentAuditEntity) ?? this.repository;

    const audit = repository.create(data);

    return repository.save(audit);
  }
}
