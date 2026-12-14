import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FileDeletionModule } from "../../../storage/file-deletion/file-deletion.module";
import { StorageModule } from "../../../storage/storage.module";
import { NotificationModule } from "../../notification/notification.module";
import { NotificationRealtimeModule } from "../../notification-realtime/notification-realtime.module";
import { UserModule } from "../../user/user.module";
import { DocumentAuditModule } from "../audit/document-audit.module";
import { DocumentFileModule } from "../document-file/document-file.module";
import { ExtractedDocumentQueueModule } from "../extracted-document-queue/extracted-document-queue.module";
import { ArchiveIncomingDocumentHandler } from "./command/archive-incoming-document/arhive-incoming-document.handler";
import { AssignIncomingDocumentToDivisionHandler } from "./command/assign-incoming-document-to-division/assign-incoming-document-to-division.handler";
import { CompleteIncomingDocumentAssignmentHandler } from "./command/complete-incoming-document-assignment/complete-incoming-document-assignment.handler";
import { CreateIncomingDocumentHandler } from "./command/create-incoming-document/create-incoming-document.handler";
import { CreateIncomingDocumentAssignmentsHandler } from "./command/create-incoming-document-assigments/create-incoming-document-assigments.handler";
import { CreateIncomingFromQueueHandler } from "./command/create-incoming-from-queue/create-incoming-from-queue.handler";
import { DeleteIncomingDocumentHandler } from "./command/delete-incoming-document/delete-incoming-document.handler";
import { DeleteIncomingDocumentAssignmentHandler } from "./command/delete-incoming-document-assignment/delete-incoming-document-assignment.handler";
import { DeleteIncomingDocumentRoutingHandler } from "./command/delete-incoming-document-routing/delete-incoming-document-routing.handler";
import { RestoreIncomingDocumentHandler } from "./command/restore-incoming-document/restore-incoming-document.handler";
import { StartIncomingDocumentAssignmentHandler } from "./command/start-incoming-document-assignment/start-incoming-document-assignment.handler";
import { UpdateIncomingDocumentStatusHandler } from "./command/update-incoming-document-status/update-incoming-document-status.handler";
import { ArchivedIncomingController } from "./controller/archived-incoming-controller";
import { IncomingDocumentController } from "./controller/incoming-document.controller";
import { IncomingDocumentActivityController } from "./controller/incoming-document-activities.controller";
import { IncomingDocumentRoutingController } from "./controller/incomint-document-routing.controller";
import { IncomingDocumentActivityEntity } from "./entities/incoming-document-activity.entity";
import { IncomingDocumentAssignmentEntity } from "./entities/incoming-document-assignment.entity";
import { IncomingDocumentAssignmentCountEntity } from "./entities/incoming-document-assignment-count.entity";
import { IncomingDocumentEntity } from "./entities/incoming-document-entity";
import { IncomingDocumentRoutingEntity } from "./entities/incoming-document-routing.entity";
import { IncomingDocumentRoutingAssignmentCounterEntity } from "./entities/incoming-document-routing-assignment-counter.entity";
import { IncomingDocumentStatusHistoryEntity } from "./entities/incoming-document-status-history-entity";
import { FindArchivedIncomingDocumentsHandler } from "./query/find-archived-incoming-documents/find-archived-incoming-documents.handler";
import { FindDivisionIncomingDocumentsHandler } from "./query/find-division-incoming-documents/find-division-incoming-documents.handler";
import { FindIncomingDocumentActivitiesHandler } from "./query/find-incoming-document-activities/find-incoming-documtn-activities.handler";
import { FindIncomingDocumentStatusHistoriesHandler } from "./query/find-incoming-document-status-histories/find-incoming-document-status-histories.handler";
import { FindIncomingDocumentsHandler } from "./query/find-incoming-documents/find-incoming-documents.handler";
import { GetAssignedDivisionNoticeCountsHandler } from "./query/get-assigned-division-notice-counts/get-assigned-division-notice-counts.handler";
import { GetDivisionIncomingDocumentAssignmentsHandler } from "./query/get-division-incoming-document-assignments/get-division-incoming-document-assignments.handler";
import { GetDivisionIncomingDocumentDetailsHandler } from "./query/get-division-incoming-document-details/get-division-incoming-document-details.handler";
import { GetIncomingDocumentAssignmentsHandler } from "./query/get-incoming-document-assignments/get-incoming-document-assignments.handler";
import { GetIncomingDocumentAssignmentsByRoutingIdHandler } from "./query/get-incoming-document-assignments-by-routing-id/get-incoming-document-assignments-by-routing-id.handler";
import { GetIncomingDocumentDetailsHandler } from "./query/get-incoming-document-detials/get-incoming-document-detials.handler";
import { GetIncomingDocumentTrackingHandler } from "./query/get-incoming-document-tracking/get-incoming-document-tracking.handler";
import { GetIncomingDocumentTrackingStatusHistoriesHandler } from "./query/get-incoming-document-tracking-status-history/get-incoming-document-tracking-status-history.handler";
import { GetIncomingDocumentFileStreamHandler } from "./query/get-incoming-file-stream/get-incoming-document-file-stream.handler";
import { GetReceiverQueueDetailsHandler } from "./query/get-receiver-queue-details/get-incoming-document-by-queue.handler";
import { SearchRoutedDivisionHandler } from "./query/search-routed-division/search-routed-division.handler";
import { IncomingDocumentActivityRepository } from "./repository/incoming-document-activity.repository";
import { IncomingDocumentAssignmentCountRepository } from "./repository/incoming-document-assignment-counts.repository";
import { IncomingDocumentAssignmentsReadRepository } from "./repository/incoming-document-assignment-repository/incoming-document-assignment.read.repository";
import { IncomingDocumentAssignmentsWriteRepository } from "./repository/incoming-document-assignment-repository/incoming-document-assignment.write.repository";
import { IncomingDocumentsReadRepository } from "./repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "./repository/incoming-document-repository/active/incoming-document.write.repository";
import { InactiveIncomingDocumentsReadRepository } from "./repository/incoming-document-repository/inactive/inactive-incoming-document.read.repository";
import { IncomingDocumentRoutingAssignmentCounterRepository } from "./repository/incoming-document-routing-assignment-counter.repository";
import { IncomingDocumentRoutingRepository } from "./repository/incoming-document-routing-repository";
import { IncomingDocumentStatusRepository } from "./repository/incoming-document-status-history.repository";
import { AssignmentCounterService } from "./services/assignment-counter.service";
import { IncomingDocumentActivityService } from "./services/incoming-document-activity.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      IncomingDocumentEntity,
      IncomingDocumentStatusHistoryEntity,
      IncomingDocumentRoutingEntity,
      IncomingDocumentAssignmentEntity,
      IncomingDocumentAssignmentCountEntity,
      IncomingDocumentRoutingAssignmentCounterEntity,
      IncomingDocumentActivityEntity,
    ]),

    UserModule,
    DocumentAuditModule,

    DocumentFileModule,
    StorageModule,
    ExtractedDocumentQueueModule,
    FileDeletionModule,

    NotificationModule,
    NotificationRealtimeModule,
  ],
  controllers: [
    IncomingDocumentController,
    IncomingDocumentRoutingController,
    ArchivedIncomingController,
    IncomingDocumentActivityController,
  ],
  providers: [
    // Repositories
    IncomingDocumentsReadRepository,
    IncomingDocumentsWriteRepository,
    IncomingDocumentRoutingRepository,
    IncomingDocumentAssignmentsWriteRepository,
    IncomingDocumentAssignmentsReadRepository,
    IncomingDocumentAssignmentCountRepository,
    IncomingDocumentRoutingAssignmentCounterRepository,
    IncomingDocumentStatusRepository,
    IncomingDocumentActivityRepository,
    InactiveIncomingDocumentsReadRepository,

    // Service
    AssignmentCounterService,
    IncomingDocumentActivityService,

    // Command handlers
    CreateIncomingDocumentHandler,
    CreateIncomingFromQueueHandler,
    CreateIncomingDocumentAssignmentsHandler,
    AssignIncomingDocumentToDivisionHandler,
    CompleteIncomingDocumentAssignmentHandler,
    DeleteIncomingDocumentAssignmentHandler,

    // Query handlers
    FindIncomingDocumentsHandler,
    GetReceiverQueueDetailsHandler,
    GetIncomingDocumentFileStreamHandler,
    GetAssignedDivisionNoticeCountsHandler,
    GetIncomingDocumentDetailsHandler,
    GetIncomingDocumentAssignmentsByRoutingIdHandler,
    GetIncomingDocumentAssignmentsHandler,
    DeleteIncomingDocumentRoutingHandler,
    SearchRoutedDivisionHandler,
    FindDivisionIncomingDocumentsHandler,
    GetDivisionIncomingDocumentDetailsHandler,
    StartIncomingDocumentAssignmentHandler,
    GetDivisionIncomingDocumentAssignmentsHandler,
    UpdateIncomingDocumentStatusHandler,
    FindIncomingDocumentStatusHistoriesHandler,
    FindIncomingDocumentActivitiesHandler,
    GetIncomingDocumentTrackingHandler,
    GetIncomingDocumentTrackingStatusHistoriesHandler,
    ArchiveIncomingDocumentHandler,
    FindArchivedIncomingDocumentsHandler,
    DeleteIncomingDocumentRoutingHandler,
    RestoreIncomingDocumentHandler,
    DeleteIncomingDocumentHandler,
  ],
})
export class IncomingDocumentModule {}
