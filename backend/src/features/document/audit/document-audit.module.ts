import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DocumentAuditController } from "./controler/document-audit.controller";
import { DocumentAuditEntity } from "./entity/document-audit.entity";
import { DocumentAuditRepository } from "./repository/document-audit.repository";
import { DocumentAuditService } from "./service/document-audit.service";
import { FindDocumentAuditsUseCase } from "./usecase/find-document-audits.usecase";

@Module({
  imports: [TypeOrmModule.forFeature([DocumentAuditEntity])],
  controllers: [DocumentAuditController],
  providers: [DocumentAuditRepository, DocumentAuditService, FindDocumentAuditsUseCase],
  exports: [DocumentAuditService],
})
export class DocumentAuditModule {}
