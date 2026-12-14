import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OutgoingDocumentNotificationHandler } from "../../../common/event-handlers/outgoing-document.notification.handler";
import { OutgoingDocumentAuditHandler } from "../../../common/event-handlers/outgoing-document-audit.handler";
import { FileDeletionModule } from "../../../storage/file-deletion/file-deletion.module";
import { StorageModule } from "../../../storage/storage.module";
import { NotificationModule } from "../../notification/notification.module";
import { NotificationRealtimeModule } from "../../notification-realtime/notification-realtime.module";
import { DocumentAuditModule } from "../audit/document-audit.module";
import { DocumentFileModule } from "../document-file/document-file.module";
import { ArchiveOutgoingDocumentHandler } from "./commands/archive-outgoing-document/archive-outgoing-document.handler";
import { CreateOutgoingDocumentHandler } from "./commands/create-outgoing-document/create-outgoing-document.handler";
import { DeleteOutgoingDocumentHandler } from "./commands/delete-outgoing-document/delete-outgoing-document.handler";
import { RestoreOutgoingDocumentHandler } from "./commands/restore-outgoing-document/restore-outgoing-document.handler";
import { UpdateOutgoingDocumentStatusHandler } from "./commands/update-outgoing-document-status/update-outgoing-document-status.handler";
import { ArchivedOutgoingDocumentController } from "./controller/archive-outgoing-documents.controller";
import { OutgoingDocumentController } from "./controller/outgoing-document-controller";
import { OutgoingDocumentEntity } from "./entities/outgoing-document-entity";
import { FindArchivedOutgoingDocumentsHandler } from "./queries/find-archived-outgoing-documents/find-archived-outgoing-documents.handler";
import { FindOutgoingDocumentsHandler } from "./queries/find-outgoing-documents/find-outgoing-documents.handler";
import { GetOutgoingDocumentHandler } from "./queries/get-outgoing-document/get-outgoing-document.handler";
import { GetOutgoingDocumentFileStreamHandler } from "./queries/get-outgoing-document-file-stream/get-outgoing-document-file-stream.handler";
import { InactiveOutgoingDocumentsRepository } from "./repository/inactive-outgoing-documents.repository";
import { OutgoingDocumentReadRepository } from "./repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "./repository/outgoing-documents.write.repository";

@Module({
  imports: [
    TypeOrmModule.forFeature([OutgoingDocumentEntity]),
    DocumentFileModule,
    StorageModule,
    DocumentAuditModule,
    FileDeletionModule,
    NotificationModule,

    NotificationRealtimeModule,
  ],
  controllers: [OutgoingDocumentController, ArchivedOutgoingDocumentController],
  providers: [
    OutgoingDocumentReadRepository,
    OutgoingDocumentWriteRepository,
    InactiveOutgoingDocumentsRepository,

    CreateOutgoingDocumentHandler,
    FindOutgoingDocumentsHandler,
    FindArchivedOutgoingDocumentsHandler,

    OutgoingDocumentAuditHandler,
    OutgoingDocumentNotificationHandler,

    GetOutgoingDocumentHandler,
    GetOutgoingDocumentFileStreamHandler,
    UpdateOutgoingDocumentStatusHandler,
    ArchiveOutgoingDocumentHandler,
    DeleteOutgoingDocumentHandler,
    RestoreOutgoingDocumentHandler,
  ],
})
export class OutgoingDocumentModule {}
