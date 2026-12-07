import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DocumentTrackingTokenControler } from "./controller/document-tracking-token.controller";
import { DocumentFileEntity } from "./entities/document-file.entity";
import { DocumentTrackingTokenEntity } from "./entities/document-tracking-token-entity";
import { DocumentFileRepository } from "./repository/document-file.repository";
import { DocumentTrackingTokenRepository } from "./repository/document-tracking-token.repository";
import { DocumentFileService } from "./service/document-file.service";
import { DocumentTrackingTokenService } from "./service/document-tracking-token.service";

@Module({
  imports: [TypeOrmModule.forFeature([DocumentFileEntity, DocumentTrackingTokenEntity])],
  controllers: [DocumentTrackingTokenControler],
  providers: [
    DocumentFileRepository,
    DocumentTrackingTokenRepository,
    DocumentFileService,
    DocumentTrackingTokenService,
  ],
  exports: [
    DocumentFileRepository,
    DocumentTrackingTokenRepository,
    DocumentFileService,
    DocumentTrackingTokenService,
  ],
})
export class DocumentFileModule {}
