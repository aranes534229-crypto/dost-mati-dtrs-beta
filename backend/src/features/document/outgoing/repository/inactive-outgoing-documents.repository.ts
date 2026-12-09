import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, SelectQueryBuilder } from "typeorm";
import { decodeCursor, encodeCursor } from "../../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { escapeLike } from "../../../../util/escapeLike";
import { FindArchivedOutgoingDocumentsQueryDto } from "../dto/query/find-arhicved-outgoing-documents-query.dto";
import { OutgoingDocumentEntity } from "../entities/outgoing-document-entity";
import { ArchivedOutgoingDocumentSortOrder } from "../enums/archived-outgoing-document-sort-order.enum";
import {
  ArchivedCursorOperator,
  ArchivedOutgoingDocumentCursor,
} from "../types/query/archived-outgoing-document-cursor.type";

type OutgoingQueryBuilder = SelectQueryBuilder<OutgoingDocumentEntity>;

@Injectable()
export class InactiveOutgoingDocumentsRepository {
  constructor(
    @InjectRepository(OutgoingDocumentEntity)
    private readonly repository: Repository<OutgoingDocumentEntity>,
  ) {}

  async findAllArchivedWithRelation(
    query: FindArchivedOutgoingDocumentsQueryDto,
  ): Promise<PaginatedResponse<OutgoingDocumentEntity>> {
    const {
      limit,
      search,
      cursor,
      sort = ArchivedOutgoingDocumentSortOrder.NEWEST_ARCHIVED,
    } = query;

    const queryBuilder = this.repository
      .createQueryBuilder("outgoing")
      .innerJoinAndSelect("outgoing.document_file", "documentFile")
      .leftJoin("documentFile.uploader", "uploader")
      .addSelect(["uploader.id", "uploader.full_name", "uploader.position"])
      .leftJoin("outgoing.archived_by", "archivedBy")
      .addSelect(["archivedBy.id", "archivedBy.full_name", "archivedBy.position"])
      .where("outgoing.archived_at IS NOT NULL");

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
        ? encodeCursor<ArchivedOutgoingDocumentCursor>({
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
   * Searches archived outgoing document subjects and document codes.
   *
   * Each UNION ALL branch can use its respective trigram GIN index.
   */
  private applyArchivedSearchFilter(
    queryBuilder: OutgoingQueryBuilder,
    search?: string,
  ): void {
    const term = search?.trim();

    if (!term) {
      return;
    }

    const escaped = escapeLike(term);

    queryBuilder.andWhere(
      `outgoing.id IN (
        SELECT subject_match.id
        FROM outgoing_documents subject_match
        WHERE subject_match.archived_at IS NOT NULL
          AND subject_match.subject ILIKE :archivedSearch

        UNION ALL

        SELECT code_match.id
        FROM document_files code_file
        INNER JOIN outgoing_documents code_match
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
   * Applies keyset pagination using (sort_column, outgoing.id).
   */
  private applyArchivedCursor(
    queryBuilder: OutgoingQueryBuilder,
    cursor: string,
    sort: ArchivedOutgoingDocumentSortOrder,
  ): void {
    const decoded = decodeCursor<ArchivedOutgoingDocumentCursor>(cursor);

    if (
      !decoded ||
      typeof decoded.id !== "string" ||
      decoded.sort !== sort ||
      typeof decoded.sortValue !== "string"
    ) {
      throw new BadRequestException("Invalid cursor for archived outgoing documents");
    }

    const { id, sortValue } = decoded;

    switch (sort) {
      case ArchivedOutgoingDocumentSortOrder.NEWEST_ARCHIVED:
        this.applyArchivedTimestampCursor(queryBuilder, "archived_at", id, "<");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_ARCHIVED:
        this.applyArchivedTimestampCursor(queryBuilder, "archived_at", id, ">");
        break;

      case ArchivedOutgoingDocumentSortOrder.NEWEST_UPLOAD:
        this.applyArchivedTimestampCursor(queryBuilder, "created_at", id, "<");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_UPLOAD:
        this.applyArchivedTimestampCursor(queryBuilder, "created_at", id, ">");
        break;

      case ArchivedOutgoingDocumentSortOrder.LATEST_PREPARED:
        this.applyArchivedDateCursor(queryBuilder, id, sortValue, "<");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_PREPARED:
        this.applyArchivedDateCursor(queryBuilder, id, sortValue, ">");
        break;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }

  /**
   * Retrieves the exact timestamp from PostgreSQL.
   *
   * This avoids JavaScript Date millisecond precision loss
   * when PostgreSQL stores microseconds.
   */
  private applyArchivedTimestampCursor(
    queryBuilder: OutgoingQueryBuilder,
    column: "archived_at" | "created_at",
    outgoingId: string,
    operator: ArchivedCursorOperator,
  ): void {
    queryBuilder.andWhere(
      `(outgoing.${column}, outgoing.id) ${operator} (
        (
          SELECT cursor_row.${column}
          FROM outgoing_documents cursor_row
          WHERE cursor_row.id = CAST(:archivedCursorId AS uuid)
            AND cursor_row.archived_at IS NOT NULL
        ),
        CAST(:archivedCursorId AS uuid)
      )`,
      {
        archivedCursorId: outgoingId,
      },
    );
  }

  /**
   * DATE columns have no timestamp precision issue.
   * The prepared date can safely come from the encoded cursor.
   */
  private applyArchivedDateCursor(
    queryBuilder: OutgoingQueryBuilder,
    outgoingId: string,
    sortValue: string,
    operator: ArchivedCursorOperator,
  ): void {
    queryBuilder.andWhere(
      `(outgoing.date_prepared, outgoing.id) ${operator} (
        CAST(:archivedSortValue AS date),
        CAST(:archivedCursorId AS uuid)
      )`,
      {
        archivedSortValue: sortValue,
        archivedCursorId: outgoingId,
      },
    );
  }

  /**
   * Sorts using the corresponding archived composite indexes.
   */
  private applyArchivedSorting(
    queryBuilder: OutgoingQueryBuilder,
    sort: ArchivedOutgoingDocumentSortOrder,
  ): void {
    switch (sort) {
      case ArchivedOutgoingDocumentSortOrder.NEWEST_ARCHIVED:
        queryBuilder
          .orderBy("outgoing.archived_at", "DESC")
          .addOrderBy("outgoing.id", "DESC");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_ARCHIVED:
        queryBuilder
          .orderBy("outgoing.archived_at", "ASC")
          .addOrderBy("outgoing.id", "ASC");
        break;

      case ArchivedOutgoingDocumentSortOrder.NEWEST_UPLOAD:
        queryBuilder
          .orderBy("outgoing.created_at", "DESC")
          .addOrderBy("outgoing.id", "DESC");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_UPLOAD:
        queryBuilder
          .orderBy("outgoing.created_at", "ASC")
          .addOrderBy("outgoing.id", "ASC");
        break;

      case ArchivedOutgoingDocumentSortOrder.LATEST_PREPARED:
        queryBuilder
          .orderBy("outgoing.date_prepared", "DESC")
          .addOrderBy("outgoing.id", "DESC");
        break;

      case ArchivedOutgoingDocumentSortOrder.OLDEST_PREPARED:
        queryBuilder
          .orderBy("outgoing.date_prepared", "ASC")
          .addOrderBy("outgoing.id", "ASC");
        break;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }

  /**
   * Generates the informational sort value stored in the cursor.
   */
  private getArchivedSortValue(
    document: OutgoingDocumentEntity,
    sort: ArchivedOutgoingDocumentSortOrder,
  ): string {
    switch (sort) {
      case ArchivedOutgoingDocumentSortOrder.NEWEST_ARCHIVED:
      case ArchivedOutgoingDocumentSortOrder.OLDEST_ARCHIVED:
        return document.archived_at!.toISOString();

      case ArchivedOutgoingDocumentSortOrder.NEWEST_UPLOAD:
      case ArchivedOutgoingDocumentSortOrder.OLDEST_UPLOAD:
        return document.created_at.toISOString();

      case ArchivedOutgoingDocumentSortOrder.LATEST_PREPARED:
      case ArchivedOutgoingDocumentSortOrder.OLDEST_PREPARED:
        return document.date_prepared;

      default:
        throw new BadRequestException("Unsupported archived sort order");
    }
  }
}
