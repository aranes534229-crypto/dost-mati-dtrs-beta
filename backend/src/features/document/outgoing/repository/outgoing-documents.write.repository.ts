import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, Repository } from "typeorm";
import { OutgoingDocumentEntity } from "../entities/outgoing-document-entity";

@Injectable()
export class OutgoingDocumentWriteRepository {
  constructor(
    @InjectRepository(OutgoingDocumentEntity)
    private readonly repository: Repository<OutgoingDocumentEntity>,
  ) {}

  async create(
    data: Partial<OutgoingDocumentEntity>,
    manager: EntityManager,
  ): Promise<OutgoingDocumentEntity> {
    const repository = manager.getRepository(OutgoingDocumentEntity);

    return repository.save(repository.create(data));
  }

  async acquireLock(manager: EntityManager, subject: string, to: string) {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `outgoing-document:${JSON.stringify([subject, to])}`,
    ]);
  }

  async update(
    manager: EntityManager,
    id: string,
    partialEntity: Partial<OutgoingDocumentEntity>,
  ): Promise<boolean> {
    const result = await manager
      .getRepository(OutgoingDocumentEntity)
      .update({ id, archived_at: IsNull() }, partialEntity);

    return (result.affected ?? 0) > 0;
  }

  async restore(manager: EntityManager, id: string): Promise<boolean> {
    const result = await manager
      .getRepository(OutgoingDocumentEntity)
      .createQueryBuilder()
      .update(OutgoingDocumentEntity)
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
    const result = await manager.getRepository(OutgoingDocumentEntity).delete({ id });

    return (result.affected ?? 0) > 0;
  }
}
