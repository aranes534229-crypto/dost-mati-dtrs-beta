import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { Idempotent } from "@nestjs/idempotency";
import { FileInterceptor } from "@nestjs/platform-express";
import { create } from "content-disposition";
import { memoryStorage } from "multer";
import type { AuthenticatedRequest } from "../../../../auth/authentication/types/authenticated-request";
import { Roles } from "../../../../auth/authorization/decorator/roles.decorator";
import { Role } from "../../../../auth/authorization/enum/roles.enum";
import { ParsePdfFilePipe } from "../../../../common/pipes/parse-pdf-file-pipe";
import { ArchiveOutgoingDocumentCommand } from "../commands/archive-outgoing-document/archive-outgoing-document.command";
import { CreateOutgoingDocumentCommand } from "../commands/create-outgoing-document/create-outgoing-document.command";
import { UpdateOutgoingDocumentStatusCommand } from "../commands/update-outgoing-document-status/update-outgoing-document-status.command";
import { UpdateOutgoingDocumentStatusDto } from "../dto/command/update-outgoing-document-status.dto";
import { CreateOutgoingDocumentDto } from "../dto/create-outgoing-document-dto";
import { FindOutgoingDocumentsQueryDto } from "../dto/find-outgoing-documents-query.dto";
import { OutgoingDocumentEntity } from "../entities/outgoing-document-entity";
import { FindOutgoingDocumentsQuery } from "../queries/find-outgoing-documents/find-outgoing-documents.query";
import { GetOutgoingDocumentQuery } from "../queries/get-outgoing-document/get-outgoing-document.query";
import { GetOutgoingDocumentFileStreamQuery } from "../queries/get-outgoing-document-file-stream/get-outgoing-document-file-stream.query";

@Controller("outgoing-documents")
export class OutgoingDocumentController {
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
    @Body() dto: CreateOutgoingDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commandBus.execute(
      new CreateOutgoingDocumentCommand(dto, file, req.user.id),
    );
  }

  @Get()
  @Roles(Role.SuperAdmin, Role.Admin)
  findAll(@Query() query: FindOutgoingDocumentsQueryDto) {
    return this.queryBus.execute(new FindOutgoingDocumentsQuery(query));
  }

  @Get(":id")
  @Roles(Role.SuperAdmin, Role.Admin)
  async findOne(
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<OutgoingDocumentEntity> {
    return this.queryBus.execute(new GetOutgoingDocumentQuery(id));
  }

  @Get(":id/file")
  @Roles(Role.SuperAdmin, Role.Admin)
  async file(@Param("id", ParseUUIDPipe) id: string) {
    const { stream, filename } = await this.queryBus.execute(
      new GetOutgoingDocumentFileStreamQuery(id),
    );

    return new StreamableFile(stream, {
      type: "application/pdf",
      disposition: create(filename, { type: "inline" }),
    });
  }

  @Patch(":id/status")
  @Roles(Role.SuperAdmin, Role.Admin)
  async updateStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateOutgoingDocumentStatusDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.commandBus.execute(
      new UpdateOutgoingDocumentStatusCommand(
        id,
        dto.status,
        req.user.id,
        dto.received_by,
        dto.date_received,
      ),
    );
  }

  @Patch(":id/archive")
  @Roles(Role.Admin, Role.SuperAdmin)
  async archive(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.commandBus.execute(new ArchiveOutgoingDocumentCommand(id, req.user.id));
  }
}
