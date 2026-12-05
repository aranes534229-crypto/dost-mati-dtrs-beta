import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { decodeCursor, encodeCursor } from "../../../../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../../../../common/pagination/paginated-response";
import { escapeLike } from "../../../../../../util/escapeLike";
import { FindArchivedIncomingDocumentsQueryDto } from "../../../dto/find-archied-incoming-dcouments-query.dto";
import { IncomingDocumentEntity } from "../../../entities/incoming-document-entity";
import { ArchivedIncomingDocumentSortOrder } from "../../../enums/archived-incoming-document-sort-order.enum";
import {
  ArchivedCursorOperator,
  ArchivedIncomingDocumentCursor,
} from "../../../types/archived-incoming-document-cursor.type";
import { IncomingQueryBuilder } from "../active/incoming-document.read.repository";

@Injectable()
export class InactiveIncomingDocumentsReadRepository {
  constructor(
    @InjectRepository(IncomingDocumentEntity)
    private readonly repository: Repository<IncomingDocumentEntity>,
  ) {}

  async findAllArchivedWithRelation(
    query: FindArchivedIncomingDocumentsQueryDto,
  ): Promise<PaginatedResponse<IncomingDocumentEntity>> {
    const {
      limit,
      search,
      cursor,
      sort = ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED,
    } = query;

    const queryBuilder = this.repository
      .createQueryBuilder("incoming")
      .innerJoinAndSelect("incoming.document_file", "documentFile")
      .leftJoin("documentFile.uploader", "uploader")
      .addSelect(["uploader.id", "uploader.full_name", "uploader.position"])
      .leftJoin("incoming.archived_by", "archivedBy")
      .addSelect(["archivedBy.id", "archivedBy.full_name", "archivedBy.position"])
      .where("incoming.archived_at IS NOT NULL");

    this.applyArchivedSearchFilter(queryBuilder, search);

    if (cursor) {
      this.applyArchivedCursor(queryBuilder, cursor, sort);
    }

    this.applyArchivedSorting(queryBuilder, sort);

    const documents = await queryBuilder.limit(limit + 1).getMany();

    const hasNextPage = documents.length > limit;

    if (hasNextPage) {
      documents.pop();
    }

    const lastDocument = documents.at(-1);

    const nextCursor =
      hasNextPage && lastDocument
        ? encodeCursor<ArchivedIncomingDocumentCursor>({
            id: lastDocument.id,
            sort,
            sortValue: this.getArchivedSortValue(lastDocument, sort),
          })
        : null;

    return {
      data: documents,
      nextCursor,
    };
  }

  /**
   * Searches both incoming document subjects and document file codes.
   *
   * Each branch can use its respective trigram index.
   */
  private applyArchivedSearchFilter(
    queryBuilder: IncomingQueryBuilder,
    search?: string,
  ): void {
    const term = search?.trim();

    if (!term) {
      return;
    }

    const escaped = escapeLike(term);

    queryBuilder.andWhere(
      `incoming.id IN (
      SELECT subject_match.id
      FROM incoming_documents subject_match
      WHERE subject_match.archived_at IS NOT NULL
        AND subject_match.subject ILIKE :archivedSearch

      UNION ALL

      SELECT code_match.id
      FROM document_files code_file
      INNER JOIN incoming_documents code_match
        ON code_match.document_file_id = code_file.id
      WHERE code_match.archived_at IS NOT NULL
        AND code_file.code ILIKE :archivedSearch
    )`,
      {
        archivedSearch: `%${escaped}%`,
      },
    );
  }

  /**
   * Applies keyset pagination using (sort_column, incoming.id).
   *
   * Timestamp values are retrieved from the database rather than
   * relying on JavaScript Date precision.
   */
  private applyArchivedCursor(
    queryBuilder: IncomingQueryBuilder,
    cursor: string,
    sort: ArchivedIncomingDocumentSortOrder,
  ): void {
    const decoded = decodeCursor<ArchivedIncomingDocumentCursor>(cursor);

    if (
      !decoded ||
      typeof decoded.id !== "string" ||
      decoded.sort !== sort ||
      typeof decoded.sortValue !== "string"
    ) {
      throw new BadRequestException("Invalid cursor for archived incoming documents");
    }

    const { id } = decoded;

    switch (sort) {
      case ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED:
      case ArchivedIncomingDocumentSortOrder.OLDEST_ARCHIVED:
        this.applyArchivedTimestampCursor(
          queryBuilder,
          "archived_at",
          id,
          sort === ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED ? "<" : ">",
        );
        break;

      case ArchivedIncomingDocumentSortOrder.NEWEST_UPLOAD:
      case ArchivedIncomingDocumentSortOrder.OLDEST_UPLOAD:
        this.applyArchivedTimestampCursor(
          queryBuilder,
          "created_at",
          id,
          sort === ArchivedIncomingDocumentSortOrder.NEWEST_UPLOAD ? "<" : ">",
        );
        break;

      case ArchivedIncomingDocumentSortOrder.LATEST_RECEIVED:
      case ArchivedIncomingDocumentSortOrder.OLDEST_RECEIVED:
        this.applyArchivedDateCursor(
          queryBuilder,
          id,
          decoded.sortValue,
          sort === ArchivedIncomingDocumentSortOrder.LATEST_RECEIVED ? "<" : ">",
        );
        break;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }

  /**
   * Uses a scalar subquery to retrieve the exact timestamp associated
   * with the cursor ID.
   *
   * This avoids timestamp precision loss from JavaScript Date.
   */
  private applyArchivedTimestampCursor(
    queryBuilder: IncomingQueryBuilder,
    column: "archived_at" | "created_at",
    incomingId: string,
    operator: ArchivedCursorOperator,
  ): void {
    queryBuilder.andWhere(
      `(incoming.${column}, incoming.id) ${operator} (
      (
        SELECT cursor_row.${column}
        FROM incoming_documents cursor_row
        WHERE cursor_row.id = CAST(:archivedCursorId AS uuid)
          AND cursor_row.archived_at IS NOT NULL
      ),
      CAST(:archivedCursorId AS uuid)
    )`,
      {
        archivedCursorId: incomingId,
      },
    );
  }

  /**
   * DATE has no timestamp precision issue, so the received date
   * can safely be taken from the encoded cursor.
   */
  private applyArchivedDateCursor(
    queryBuilder: IncomingQueryBuilder,
    incomingId: string,
    sortValue: string,
    operator: ArchivedCursorOperator,
  ): void {
    queryBuilder.andWhere(
      `(incoming.date_received, incoming.id) ${operator} (
      CAST(:archivedSortValue AS date),
      CAST(:archivedCursorId AS uuid)
    )`,
      {
        archivedSortValue: sortValue,
        archivedCursorId: incomingId,
      },
    );
  }

  /**
   * Sorts using matching composite index columns.
   */
  private applyArchivedSorting(
    queryBuilder: IncomingQueryBuilder,
    sort: ArchivedIncomingDocumentSortOrder,
  ): void {
    switch (sort) {
      case ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED:
        queryBuilder
          .orderBy("incoming.archived_at", "DESC")
          .addOrderBy("incoming.id", "DESC");
        break;

      case ArchivedIncomingDocumentSortOrder.OLDEST_ARCHIVED:
        queryBuilder
          .orderBy("incoming.archived_at", "ASC")
          .addOrderBy("incoming.id", "ASC");
        break;

      case ArchivedIncomingDocumentSortOrder.NEWEST_UPLOAD:
        queryBuilder
          .orderBy("incoming.created_at", "DESC")
          .addOrderBy("incoming.id", "DESC");
        break;

      case ArchivedIncomingDocumentSortOrder.OLDEST_UPLOAD:
        queryBuilder
          .orderBy("incoming.created_at", "ASC")
          .addOrderBy("incoming.id", "ASC");
        break;

      case ArchivedIncomingDocumentSortOrder.LATEST_RECEIVED:
        queryBuilder
          .orderBy("incoming.date_received", "DESC")
          .addOrderBy("incoming.id", "DESC");
        break;

      case ArchivedIncomingDocumentSortOrder.OLDEST_RECEIVED:
        queryBuilder
          .orderBy("incoming.date_received", "ASC")
          .addOrderBy("incoming.id", "ASC");
        break;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }

  /**
   * Generates the informational sort value stored in the cursor.
   */
  private getArchivedSortValue(
    document: IncomingDocumentEntity,
    sort: ArchivedIncomingDocumentSortOrder,
  ): string {
    switch (sort) {
      case ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED:
      case ArchivedIncomingDocumentSortOrder.OLDEST_ARCHIVED:
        return document.archived_at!.toISOString();

      case ArchivedIncomingDocumentSortOrder.NEWEST_UPLOAD:
      case ArchivedIncomingDocumentSortOrder.OLDEST_UPLOAD:
        return document.created_at.toISOString();

      case ArchivedIncomingDocumentSortOrder.LATEST_RECEIVED:
      case ArchivedIncomingDocumentSortOrder.OLDEST_RECEIVED:
        return document.date_received;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }
}
