import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { IncomingDocumentEntity } from "../../../entities/incoming-document-entity";

@Injectable()
export class IncomingDocumentsWriteRepository {
  constructor(
    @InjectRepository(IncomingDocumentEntity)
    private readonly repository: Repository<IncomingDocumentEntity>,
  ) {}
  async create(
    data: Partial<IncomingDocumentEntity>,
    manager: EntityManager,
  ): Promise<IncomingDocumentEntity> {
    const repository = manager.getRepository(IncomingDocumentEntity);
    return repository.save(repository.create(data));
  }

  async update(
    id: string,
    payload: Partial<IncomingDocumentEntity>,
    manager: EntityManager,
  ): Promise<boolean> {
    const result = await manager.update(IncomingDocumentEntity, id, payload);

    return (result.affected ?? 0) > 0;
  }

  async acquireLock(manager: EntityManager, subject: string, documentFrom: string) {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `incoming-document:${JSON.stringify([subject, documentFrom])}`,
    ]);
  }

  async archive(
    id: string,
    archived_by_id: string,
    manager: EntityManager,
  ): Promise<boolean> {
    const result = await manager
      .getRepository(IncomingDocumentEntity)
      .createQueryBuilder()
      .update(IncomingDocumentEntity)
      .set({
        archived_at: () => "CURRENT_TIMESTAMP",
        archived_by_id,
      })
      .where("id = :id", { id })
      .andWhere("archived_at IS NULL")
      .execute();

    return (result.affected ?? 0) > 0;
  }

  async restore(manager: EntityManager, id: string): Promise<boolean> {
    const result = await manager
      .getRepository(IncomingDocumentEntity)
      .createQueryBuilder()
      .update(IncomingDocumentEntity)
      .set({
        archived_at: null,
        archived_by_id: null,
      })
      .where("id = :id", { id })
      .andWhere("archived_at IS NOT NULL")
      .execute();

    return (result.affected ?? 0) > 0;
  }

  async delete(manager: EntityManager, id: string): Promise<boolean> {
    const result = await manager.getRepository(IncomingDocumentEntity).delete({ id });

    return (result.affected ?? 0) > 0;
  }
}
