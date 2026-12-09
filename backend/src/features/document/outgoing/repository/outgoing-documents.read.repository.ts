import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, Repository, SelectQueryBuilder } from "typeorm";
import { decodeCursor, encodeCursor } from "../../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { capitalizeWords } from "../../../../util/capitalizer";
import { escapeLike } from "../../../../util/escapeLike";
import { FindOutgoingDocumentsQueryDto } from "../dto/find-outgoing-documents-query.dto";
import {
  OutgoingDocumentEntity,
  OutgoingDocumentStatus,
} from "../entities/outgoing-document-entity";
import { OutgoingDocumentDateField } from "../enums/outgoing-document-date-field.enum";
import { OutgoingDocumentSortOrder } from "../enums/outgoing-document-sort-order.enum";
import {
  DuplicateCheckResult,
  DuplicateQueryResult,
} from "../types/command/outgoing-document-duplicate.types";
import { OutgoingDocumentCursor } from "../types/outgoing-document-cursor.type";

type OutgoingQueryBuilder = SelectQueryBuilder<OutgoingDocumentEntity>;

@Injectable()
export class OutgoingDocumentReadRepository {
  private static readonly APP_TIME_ZONE = "Asia/Manila";

  constructor(
    @InjectRepository(OutgoingDocumentEntity)
    private readonly repository: Repository<OutgoingDocumentEntity>,
  ) {}

  async findAllWithRelation(
    query: FindOutgoingDocumentsQueryDto,
  ): Promise<PaginatedResponse<OutgoingDocumentEntity>> {
    const {
      limit,
      search,
      status,
      dateField,
      startDate,
      endDate,
      cursor,
      sort = OutgoingDocumentSortOrder.NewestUpload,
    } = query;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException("startDate must not be later than endDate");
    }

    const queryBuilder = this.repository
      .createQueryBuilder("outgoing")
      .innerJoinAndSelect("outgoing.document_file", "documentFile")
      .leftJoinAndSelect("documentFile.uploader", "uploader")
      .where("outgoing.archived_at IS NULL");

    this.applySearchFilter(queryBuilder, search);
    this.applyStatusFilter(queryBuilder, status);
    this.applyDateFilter(queryBuilder, dateField, startDate, endDate);

    if (cursor) {
      this.applyCursor(queryBuilder, cursor, sort);
    }

    this.applySorting(queryBuilder, sort);

    // Fetch one extra row to determine whether another page exists.
    // Every join is one-to-one or many-to-one, so limit() is safe.
    const documents = await queryBuilder.limit(limit + 1).getMany();
    const hasNextPage = documents.length > limit;

    if (hasNextPage) {
      documents.pop();
    }

    const lastDocument = documents.at(-1);

    const nextCursor =
      hasNextPage && lastDocument
        ? encodeCursor<OutgoingDocumentCursor>({
            id: lastDocument.id,
            sort,
            sortValue: this.getSortValue(lastDocument, sort),
          })
        : null;

    return { data: documents, nextCursor };
  }

  private applySearchFilter(queryBuilder: OutgoingQueryBuilder, search?: string): void {
    const term = search?.trim();

    if (!term) {
      return;
    }

    const escaped = escapeLike(term);

    // Two independent branches so each can use its own trigram GIN index:
    //   - outgoing_documents.subject -> idx_outgoing_documents_active_subject_trgm
    //   - document_files.code        -> idx_document_files_code_trgm
    //
    // Both branches exclude archived outgoing documents.
    // UNION ALL avoids the deduplication step.

    queryBuilder.andWhere(
      `outgoing.id IN (
        SELECT subject_match.id
        FROM outgoing_documents subject_match
        WHERE subject_match.archived_at IS NULL
          AND subject_match.subject ILIKE :search

        UNION ALL

        SELECT code_match.id
        FROM document_files code_file
        INNER JOIN outgoing_documents code_match
          ON code_match.document_file_id = code_file.id
        WHERE code_match.archived_at IS NULL
          AND code_file.code ILIKE :search
      )`,
      { search: `%${escaped}%` },
    );
  }

  private applyStatusFilter(
    queryBuilder: OutgoingQueryBuilder,
    status?: OutgoingDocumentStatus,
  ): void {
    if (status) {
      queryBuilder.andWhere("outgoing.status = :status", { status });
    }
  }

  private applyDateFilter(
    queryBuilder: OutgoingQueryBuilder,
    dateField: OutgoingDocumentDateField,
    startDate?: string,
    endDate?: string,
  ): void {
    if (dateField === OutgoingDocumentDateField.UploadDate) {
      // Convert date-only bounds to Manila-midnight instants.
      // The created_at column remains untouched, allowing index usage.
      const tz = OutgoingDocumentReadRepository.APP_TIME_ZONE;

      if (startDate) {
        queryBuilder.andWhere(
          `outgoing.created_at >= (CAST(:startDate AS date)::timestamp AT TIME ZONE :tz)`,
          { startDate, tz },
        );
      }

      if (endDate) {
        // Exclusive upper bound: midnight at the start of the following day.
        queryBuilder.andWhere(
          `outgoing.created_at < ((CAST(:endDate AS date) + 1)::timestamp AT TIME ZONE :tz)`,
          { endDate, tz },
        );
      }

      return;
    }

    // DatePrepared: date_prepared is a DATE column.
    if (startDate) {
      queryBuilder.andWhere("outgoing.date_prepared >= :startDate", { startDate });
    }

    if (endDate) {
      queryBuilder.andWhere("outgoing.date_prepared <= :endDate", { endDate });
    }
  }

  private applyCursor(
    queryBuilder: OutgoingQueryBuilder,
    cursor: string,
    sort: OutgoingDocumentSortOrder,
  ): void {
    const decoded = decodeCursor<OutgoingDocumentCursor>(cursor);

    if (
      !decoded ||
      typeof decoded.id !== "string" ||
      decoded.sort !== sort ||
      typeof decoded.sortValue !== "string"
    ) {
      throw new BadRequestException("Invalid cursor for outgoing documents");
    }

    const { id, sortValue } = decoded;

    switch (sort) {
      case OutgoingDocumentSortOrder.NewestUpload:
        this.applyUploadCursor(queryBuilder, id, "<");
        break;

      case OutgoingDocumentSortOrder.OldestUpload:
        this.applyUploadCursor(queryBuilder, id, ">");
        break;

      case OutgoingDocumentSortOrder.LatestPrepared:
        this.applyCursorCondition(
          queryBuilder,
          "outgoing.date_prepared",
          "date",
          sortValue,
          id,
          "<",
        );
        break;

      case OutgoingDocumentSortOrder.SubjectAsc:
        this.applyCursorCondition(
          queryBuilder,
          "outgoing.subject",
          "text",
          sortValue,
          id,
          ">",
        );
        break;

      default:
        throw new BadRequestException("Unsupported sort order");
    }
  }

  /**
   * Sort key is (outgoing.created_at, outgoing.id).
   *
   * The exact created_at value is retrieved from the database instead of
   * using the cursor's ISO timestamp because JavaScript Date has
   * millisecond precision while PostgreSQL timestamptz has microseconds.
   *
   * This prevents skipped or duplicated records when timestamps are close.
   */
  private applyUploadCursor(
    queryBuilder: OutgoingQueryBuilder,
    outgoingId: string,
    operator: "<" | ">",
  ): void {
    queryBuilder.andWhere(
      `(outgoing.created_at, outgoing.id) ${operator} (
        (SELECT cursor_doc.created_at
           FROM outgoing_documents cursor_doc
          WHERE cursor_doc.id = CAST(:cursorId AS uuid)),
        CAST(:cursorId AS uuid)
      )`,
      { cursorId: outgoingId },
    );
  }

  /**
   * Row-wise comparison allows PostgreSQL to use a composite index range
   * on (column, id) instead of evaluating an OR condition.
   */
  private applyCursorCondition(
    queryBuilder: OutgoingQueryBuilder,
    column: string,
    castType: "date" | "text",
    sortValue: string,
    id: string,
    operator: "<" | ">",
  ): void {
    queryBuilder.andWhere(
      `(${column}, outgoing.id) ${operator} (CAST(:cursorValue AS ${castType}), CAST(:cursorId AS uuid))`,
      { cursorValue: sortValue, cursorId: id },
    );
  }

  private applySorting(
    queryBuilder: OutgoingQueryBuilder,
    sort: OutgoingDocumentSortOrder,
  ): void {
    switch (sort) {
      case OutgoingDocumentSortOrder.NewestUpload:
        queryBuilder
          .orderBy("outgoing.created_at", "DESC")
          .addOrderBy("outgoing.id", "DESC");
        break;

      case OutgoingDocumentSortOrder.OldestUpload:
        queryBuilder
          .orderBy("outgoing.created_at", "ASC")
          .addOrderBy("outgoing.id", "ASC");
        break;

      case OutgoingDocumentSortOrder.LatestPrepared:
        queryBuilder
          .orderBy("outgoing.date_prepared", "DESC")
          .addOrderBy("outgoing.id", "DESC");
        break;

      case OutgoingDocumentSortOrder.SubjectAsc:
        queryBuilder.orderBy("outgoing.subject", "ASC").addOrderBy("outgoing.id", "ASC");
        break;

      default:
        throw new BadRequestException("Unsupported sort order");
    }
  }

  private getSortValue(
    document: OutgoingDocumentEntity,
    sort: OutgoingDocumentSortOrder,
  ): string {
    switch (sort) {
      case OutgoingDocumentSortOrder.NewestUpload:
      case OutgoingDocumentSortOrder.OldestUpload:
        // Informational only. Exact created_at is re-read from the database.
        return document.created_at.toISOString();

      case OutgoingDocumentSortOrder.LatestPrepared:
        return document.date_prepared;

      case OutgoingDocumentSortOrder.SubjectAsc:
        return document.subject;
    }
  }

  async checkDuplicates(
    manager: EntityManager,
    input: {
      subject: string;
      to: string;
      force: boolean;
    },
  ): Promise<DuplicateCheckResult> {
    if (input.force) {
      return { type: "none" };
    }

    const subject = capitalizeWords(input.subject);
    const to = capitalizeWords(input.to);

    const rows = await manager
      .createQueryBuilder(OutgoingDocumentEntity, "outgoing")
      .innerJoin("outgoing.document_file", "file")
      .select("outgoing.id", "id")
      .addSelect("file.code", "code")
      .addSelect("(outgoing.subject = :subject)", "subject_match")
      .addSelect("(outgoing.to = :to)", "to_match")
      .where("outgoing.subject = :subject", { subject })
      .andWhere("outgoing.to = :to", { to })
      .andWhere("outgoing.archived_at IS NULL")
      .getRawMany<DuplicateQueryResult>();

    if (rows.length === 0) {
      return { type: "none" };
    }

    return {
      type: "conflict",
      conflicts: rows.map((row) => ({
        id: row.id,
        code: row.code,
        columns: ["subject", "to"],
      })),
    };
  }

  async findById(id: string): Promise<OutgoingDocumentEntity | null> {
    return this.repository.findOne({
      where: { id },
      relations: {
        document_file: true,
      },
    });
  }

  async findByIdWithFile(id: string): Promise<OutgoingDocumentEntity | null> {
    return this.repository.findOne({
      where: {
        id,
        archived_at: IsNull(),
      },
      relations: {
        document_file: true,
      },
    });
  }

  async findForUpdate(
    manager: EntityManager,
    id: string,
  ): Promise<OutgoingDocumentEntity | null> {
    return manager.getRepository(OutgoingDocumentEntity).findOne({
      where: {
        id,
      },
      lock: {
        mode: "pessimistic_write",
      },
    });
  }
}
