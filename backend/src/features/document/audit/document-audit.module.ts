import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DocumentAuditEntity } from "./entity/document-audit.entity";
import { DocumentAuditRepository } from "./repository/document-audit.repository";
import { DocumentAuditService } from "./service/document-audit.service";

@Module({
  imports: [TypeOrmModule.forFeature([DocumentAuditEntity])],
  providers: [DocumentAuditRepository, DocumentAuditService],
  exports: [DocumentAuditService],
})
export class DocumentAuditModule {}
