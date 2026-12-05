import { Injectable, NotFoundException } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { generateToken, hashToken } from "../../../../util/token";
import { DocumentTrackingTokenEntity } from "../entities/document-tracking-token-entity";
import { DocumentTrackingTokenRepository } from "../repository/document-tracking-token.repository";

@Injectable()
export class DocumentTrackingTokenService {
  constructor(
    private readonly trackingRepository: DocumentTrackingTokenRepository,
    private readonly dataSource: DataSource,
  ) {}

  async create(documentFileId: string, manager?: EntityManager): Promise<string> {
    const token = generateToken();
    const hashedToken = hashToken(token);

    await this.trackingRepository.create(documentFileId, hashedToken, manager);

    return token;
  }

  async findByRawToken(
    rawToken: string,
    manager?: EntityManager,
  ): Promise<DocumentTrackingTokenEntity> {
    const hashedToken = hashToken(rawToken);

    const trackingToken = await this.trackingRepository.findByTokenHash(
      hashedToken,
      manager,
    );

    if (!trackingToken) {
      throw new NotFoundException(
        "This tracking link is invalid or no longer available. Please contact the receiving office for assistance.",
      );
    }

    return trackingToken;
  }

  async regenerate(documentFileId: string): Promise<string> {
    return this.dataSource.transaction(async (manager) => {
      const trackingToken = await this.trackingRepository.findForUpodate(
        documentFileId,
        manager,
      );

      if (!trackingToken) {
        throw new NotFoundException("Document tracking token was not found.");
      }

      const token = generateToken();
      const hashedToken = hashToken(token);

      await this.trackingRepository.updateToken(documentFileId, hashedToken, manager);

      return token;
    });
  }
}
