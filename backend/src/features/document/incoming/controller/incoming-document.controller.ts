import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { Idempotent } from "@nestjs/idempotency";
import { FileInterceptor } from "@nestjs/platform-express";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { create } from "content-disposition";
import { memoryStorage } from "multer";
import { Public } from "../../../../auth/authentication/decorators/public.decorator";
import { TrackingThrottlerGuard } from "../../../../auth/authentication/guard/tracking-throttler.guard";
import type { AuthenticatedRequest } from "../../../../auth/authentication/types/authenticated-request";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { ParsePdfFilePipe } from "../../../../common/pipes/parse-pdf-file-pipe";
import { ArchiveIncomingDocumentCommand } from "../command/archive-incoming-document/archive-incoming-document.command";
import { AssignIncomingDocumentToDivisionCommand } from "../command/assign-incoming-document-to-division/assign-incoming-document-to-division.command";
import { CompleteIncomingDocumentAssignmentCommand } from "../command/complete-incoming-document-assignment/complete-incoming-document-assignment.command";
import { CreateIncomingDocumentCommand } from "../command/create-incoming-document/create-incoming-document.command";
import { CreateIncomingDocumentAssignmentsCommand } from "../command/create-incoming-document-assigments/create-incoming-document-assigments.command";
import { CreateIncomingFromQueueCommand } from "../command/create-incoming-from-queue/create-incoming-from-queue.command";
import { DeleteIncomingDocumentAssignmentCommand } from "../command/delete-incoming-document-assignment/delete-incoming-document-assignment.command";
import { DeleteIncomingDocumentRoutingCommand } from "../command/delete-incoming-document-routing/delete-incoming-document-routing.command";
import { UpdateIncomingDocumentStatusCommand } from "../command/update-incoming-document-status/update-incoming-document-status.command";
import { AssignIncomingDocumentToDivisionDto } from "../dto/assign-incoming-document-to-division";
import { CompleteIncomingDocumentAssignmentDto } from "../dto/complete-incoming-document-assignment-dto";
import { CreateIncomingDocumentDto } from "../dto/create-incoming-document.dto";
import { CreateIncomingDocumentAssignmentsDto } from "../dto/create-incoming-document-assignments-dto";
import { FindIncomingDocumentStatusHistoriesQueryDto } from "../dto/find-incoming-document-status-histories-query.dto";
import { FindIncomingDocumentTrackingStatusHistoriesQueryDto } from "../dto/find-incoming-document-tracking-status-history-query.dto";
import { FindIncomingDocumentsQueryDto } from "../dto/find-incoming-documents-query.dto";
import { GetIncomingDocumentAssignmentsDto } from "../dto/get-incoming-document-assignments-dto";
import { IncomingDocumentDetailsDto } from "../dto/incoming-document-details.dto";
import { UpdateIncomingDocumentStatusDto } from "../dto/update-incoming-document-status.dto";
import { FindIncomingDocumentStatusHistoriesQuery } from "../query/find-incoming-document-status-histories/find-incoming-document-status-histories.query";
import { FindIncomingDocumentsQuery } from "../query/find-incoming-documents/find-incoming-documents.query";
import { GetAssignedDivisionNoticeCountsQuery } from "../query/get-assigned-division-notice-counts/get-assigned-division-notice-counts.query";
import { GetIncomingDocumentAssignmentsQuery } from "../query/get-incoming-document-assignments/get-incoming-document-assignments.query";
import { GetIncomingDocumentAssignmentsByRoutingIdQuery } from "../query/get-incoming-document-assignments-by-routing-id/get-incoming-document-assignments-by-routing-id.query";
import { GetIncomingDocumentDetailsQuery } from "../query/get-incoming-document-detials/get-incoming-document-details.query";
import { GetIncomingDocumentTrackingQuery } from "../query/get-incoming-document-tracking/get-incoming-document-tracking.query";
import { GetIncomingDocumentTrackingStatusHistoriesQuery } from "../query/get-incoming-document-tracking-status-history/get-incoming-document-tracking-status-history.query";
import { GetIncomingDocumentFileStreamQuery } from "../query/get-incoming-file-stream/get-incoming-document-file-stream.query";
import { GetReceiverQueueDetailsQuery } from "../query/get-receiver-queue-details/get-receiver-queue-details.query";
import { SearchRoutedDivisionQuery } from "../query/search-routed-division/search-routed-division.query";

@Controller("incoming-documents")
export class IncomingDocumentController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  @Roles(Role.Admin, Role.SuperAdmin)
  @Idempotent({
    required: true,
    ttl: "24h",
    lockTtl: "30s",
  })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  async create(
    @UploadedFile(ParsePdfFilePipe) file: Express.Multer.File,
    @Body() dto: CreateIncomingDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new CreateIncomingDocumentCommand(dto, file, req.user.id),
    );
  }

  @Post("from-queue/:queueId")
  @Roles(Role.Admin, Role.SuperAdmin)
  @Idempotent({
    required: true,
    ttl: "24h",
    lockTtl: "30s",
  })
  async createFromQueue(
    @Param("queueId", ParseUUIDPipe) queueId: string,
    @Body() dto: CreateIncomingDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new CreateIncomingFromQueueCommand(queueId, dto, req.user.id),
    );
  }

  @Post(":incomingDocumentId/assignments")
  @Roles(Role.SuperAdmin, Role.Admin)
  createAssignments(
    @Param("incomingDocumentId", ParseUUIDPipe) incomingDocumentId: string,
    @Body() dto: CreateIncomingDocumentAssignmentsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new CreateIncomingDocumentAssignmentsCommand(incomingDocumentId, dto, req.user.id),
    );
  }

  @Get()
  @Roles(Role.SuperAdmin, Role.Admin)
  findAll(@Query() query: FindIncomingDocumentsQueryDto) {
    return this.queryBus.execute(new FindIncomingDocumentsQuery(query));
  }

  @Get(":id/routed-divisions/search")
  @Roles(Role.SuperAdmin, Role.Admin)
  searchRoutedDivisions(
    @Param("id", ParseUUIDPipe) id: string,
    @Query("search") search = "",
  ) {
    return this.queryBus.execute(new SearchRoutedDivisionQuery(id, search));
  }

  // reciever viewing handler, implemented here to either view, incoming(approved),
  // invalidation reponse(invalidated). it is implemented here to avoid CD
  // see module for queue and incoming for more info.
  @Get("receiver-queue/:queueId")
  @Roles(Role.ReceiverOfficer)
  getReceiverQueueDetails(@Param("queueId", ParseUUIDPipe) queueId: string) {
    return this.queryBus.execute(new GetReceiverQueueDetailsQuery(queueId));
  }

  @Get(":id/file")
  @Roles(Role.SuperAdmin, Role.Admin, Role.Division)
  async file(@Param("id", ParseUUIDPipe) id: string) {
    const { stream, filename } = await this.queryBus.execute(
      new GetIncomingDocumentFileStreamQuery(id),
    );

    return new StreamableFile(stream, {
      type: "application/pdf",
      disposition: create(filename, { type: "inline" }),
    });
  }

  @Get(":incomingDocumentId/assigned-division-notice-counts")
  @Roles(Role.Admin, Role.SuperAdmin)
  async getAssignedDivisionNoticeCounts(
    @Param("incomingDocumentId", ParseUUIDPipe) incomingDocumentId: string,
  ) {
    return this.queryBus.execute(
      new GetAssignedDivisionNoticeCountsQuery(incomingDocumentId),
    );
  }

  @Get(":id")
  @Roles(Role.Admin, Role.SuperAdmin)
  async findById(
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<IncomingDocumentDetailsDto> {
    return this.queryBus.execute(new GetIncomingDocumentDetailsQuery(id));
  }

  @Post("assign-to-division")
  @Roles(Role.Admin, Role.SuperAdmin)
  assignToDivision(
    @Body() dto: AssignIncomingDocumentToDivisionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new AssignIncomingDocumentToDivisionCommand(dto, req.user.id),
    );
  }

  @Get(":routingId/routing/assignments")
  @Roles(Role.Admin, Role.SuperAdmin)
  getAssignmentsByRoutingId(@Param("routingId", ParseUUIDPipe) routingId: string) {
    return this.queryBus.execute(
      new GetIncomingDocumentAssignmentsByRoutingIdQuery(routingId),
    );
  }

  @Get(":incomingDocumentId/assignments")
  @Roles(Role.Admin, Role.SuperAdmin)
  getAssignments(
    @Param("incomingDocumentId", ParseUUIDPipe)
    incomingDocumentId: string,
    @Query() filters: GetIncomingDocumentAssignmentsDto,
  ) {
    return this.queryBus.execute(
      new GetIncomingDocumentAssignmentsQuery(incomingDocumentId, filters),
    );
  }

  @Patch("assignments/:assignmentId/complete")
  @Roles(Role.Admin, Role.Division, Role.SuperAdmin)
  async completeAssignment(
    @Param("assignmentId", ParseUUIDPipe) assignmentId: string,
    @Body() dto: CompleteIncomingDocumentAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.commandBus.execute(
      new CompleteIncomingDocumentAssignmentCommand(
        assignmentId,
        req.user.id,
        req.user.role_id,
        dto,
      ),
    );
  }

  @Patch(":id/status")
  @Roles(Role.Division, Role.SuperAdmin, Role.Admin)
  async updateStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncomingDocumentStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new UpdateIncomingDocumentStatusCommand(
        id,
        dto.status,
        req.user.id,
        req.user.division_id,
        dto.remarks,
      ),
    );
  }

  @Get(":id/status-histories")
  @Roles(Role.SuperAdmin, Role.Admin, Role.Division)
  findStatusHistories(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: FindIncomingDocumentStatusHistoriesQueryDto,
  ) {
    return this.queryBus.execute(new FindIncomingDocumentStatusHistoriesQuery(id, query));
  }

  // Client tracking for incoming document
  @Public()
  @Get(":token/tracking")
  @UseGuards(TrackingThrottlerGuard)
  @SkipThrottle({ default: true })
  @Throttle({ tracking: {} })
  async getTracking(@Param("token") token: string) {
    return this.queryBus.execute(new GetIncomingDocumentTrackingQuery(token));
  }

  // Client tracking: incoming document status histories
  @Public()
  @Get(":token/tracking/status-histories")
  @UseGuards(TrackingThrottlerGuard)
  @SkipThrottle({ default: true })
  @Throttle({ tracking: {} })
  async getTrackingStatusHistories(
    @Param("token") token: string,
    @Query() query: FindIncomingDocumentTrackingStatusHistoriesQueryDto,
  ) {
    return this.queryBus.execute(
      new GetIncomingDocumentTrackingStatusHistoriesQuery(token, query),
    );
  }

  @Delete(":incomingDocumentId/assignments/:assignmentId")
  @Roles(Role.SuperAdmin, Role.Admin)
  async deleteAssignment(
    @Param("incomingDocumentId", ParseUUIDPipe) incomingDocumentId: string,
    @Param("assignmentId", ParseUUIDPipe) assignmentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new DeleteIncomingDocumentAssignmentCommand(
        assignmentId,
        incomingDocumentId,
        req.user.id,
      ),
    );
  }

  @Delete("routings/:routingId")
  @Roles(Role.Admin, Role.SuperAdmin)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteRouting(
    @Param("routingId", new ParseUUIDPipe()) routingId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.commandBus.execute(
      new DeleteIncomingDocumentRoutingCommand(routingId, req.user.id),
    );
  }

  @Patch(":id/archive")
  @Roles(Role.Admin, Role.SuperAdmin)
  async archive(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.commandBus.execute(new ArchiveIncomingDocumentCommand(id, req.user.id));
  }
}
