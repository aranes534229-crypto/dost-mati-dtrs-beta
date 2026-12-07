import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { DocumentTrackingTokenEntity } from "../entities/document-tracking-token-entity";

@Injectable()
export class DocumentTrackingTokenRepository {
  constructor(
    @InjectRepository(DocumentTrackingTokenEntity)
    private readonly repository: Repository<DocumentTrackingTokenEntity>,
  ) {}

  private getRepository(manager?: EntityManager) {
    return manager ? manager.getRepository(DocumentTrackingTokenEntity) : this.repository;
  }

  async create(
    documentFileId: string,
    tokenHash: string,
    manager?: EntityManager,
  ): Promise<DocumentTrackingTokenEntity> {
    const repository = this.getRepository(manager);

    const trackingToken = repository.create({
      documentFileId,
      tokenHash,
    });

    return repository.save(trackingToken);
  }

  async findForUpodate(
    documentFileId: string,
    manager: EntityManager,
  ): Promise<DocumentTrackingTokenEntity | null> {
    return manager.getRepository(DocumentTrackingTokenEntity).findOne({
      where: { documentFileId },
      lock: { mode: "pessimistic_write" },
    });
  }

  async findByTokenHash(
    tokenHash: string,
    manager?: EntityManager,
  ): Promise<DocumentTrackingTokenEntity | null> {
    const repository = this.getRepository(manager);
    return repository.findOne({
      where: { tokenHash },
    });
  }

  async updateToken(
    documentFileId: string,
    tokenHash: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = this.getRepository(manager);

    await repository.update({ documentFileId }, { tokenHash });
  }

  async deleteByDocumentFileId(
    manager: EntityManager,
    documentFileId: string,
  ): Promise<boolean> {
    const result = await manager
      .getRepository(DocumentTrackingTokenEntity)
      .delete({ documentFileId });

    return (result.affected ?? 0) > 0;
  }
}
