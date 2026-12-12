import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository, SelectQueryBuilder } from "typeorm";

import { decodeCursor, encodeCursor } from "../../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { escapeLike } from "../../../../util/escapeLike";
import {
  DocumentAuditDirection,
  DocumentAuditEntity,
  DocumentAuditEvent,
} from "../entity/document-audit.entity";
import { FindDocumentAuditsQueryDto } from "../enun/find-document-audits-query.enum";

export type DocumentAuditQueryBuilder = SelectQueryBuilder<DocumentAuditEntity>;

@Injectable()
export class DocumentAuditRepository {
  private static readonly APP_TIME_ZONE = "Asia/Manila";

  constructor(
    @InjectRepository(DocumentAuditEntity)
    private readonly repository: Repository<DocumentAuditEntity>,
  ) {}

  async create(
    data: Partial<DocumentAuditEntity>,
    manager?: EntityManager,
  ): Promise<DocumentAuditEntity> {
    const repository = manager?.getRepository(DocumentAuditEntity) ?? this.repository;

    const audit = repository.create(data);

    return repository.save(audit);
  }

  async findAll(
    query: FindDocumentAuditsQueryDto,
  ): Promise<PaginatedResponse<DocumentAuditEntity>> {
    const { limit = 20, search, direction, event, startDate, endDate, cursor } = query;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException("startDate must not be later than endDate");
    }

    const queryBuilder = this.repository
      .createQueryBuilder("audit")
      .leftJoin("audit.actor", "actor")
      .leftJoin("actor.role", "role")
      .addSelect([
        "actor.id",
        "actor.full_name",
        "actor.position",
        "role.id",
        "role.name",
      ]);

    this.applySearchFilter(queryBuilder, search);
    this.applyDirectionFilter(queryBuilder, direction);
    this.applyEventFilter(queryBuilder, event);
    this.applyDateFilter(queryBuilder, startDate, endDate);
    this.applyCursorFilter(queryBuilder, cursor);

    const audits = await queryBuilder
      .orderBy("audit.created_at", "DESC")
      .addOrderBy("audit.id", "DESC")
      .take(limit + 1)
      .getMany();

    const hasNextPage = audits.length > limit;

    if (hasNextPage) {
      audits.pop();
    }

    const lastAudit = audits.at(-1);

    return {
      data: audits,
      nextCursor: hasNextPage && lastAudit ? encodeCursor({ id: lastAudit.id }) : null,
    };
  }

  private applySearchFilter(
    queryBuilder: DocumentAuditQueryBuilder,
    search?: string,
  ): void {
    const term = search?.trim();

    if (!term) return;

    const escaped = escapeLike(term);

    queryBuilder.andWhere(
      `(
        audit.subject ILIKE :search ESCAPE '\\'
        OR audit.tracking_code ILIKE :search ESCAPE '\\'
      )`,
      { search: `%${escaped}%` },
    );
  }

  private applyDirectionFilter(
    queryBuilder: DocumentAuditQueryBuilder,
    direction?: DocumentAuditDirection,
  ): void {
    if (direction) {
      queryBuilder.andWhere("audit.direction = :direction", {
        direction,
      });
    }
  }

  private applyEventFilter(
    queryBuilder: DocumentAuditQueryBuilder,
    event?: DocumentAuditEvent,
  ): void {
    if (event) {
      queryBuilder.andWhere("audit.event = :event", { event });
    }
  }

  private applyDateFilter(
    queryBuilder: DocumentAuditQueryBuilder,
    startDate?: string,
    endDate?: string,
  ): void {
    const tz = DocumentAuditRepository.APP_TIME_ZONE;

    // created_at is timestamptz.
    // Convert date-only bounds to Manila-midnight instants so filtering
    // does not depend on the database session timezone.
    // Keep the column untouched so its index can be used.
    if (startDate) {
      queryBuilder.andWhere(
        `audit.created_at >= (
          CAST(:startDate AS date)::timestamp AT TIME ZONE :tz
        )`,
        { startDate, tz },
      );
    }

    if (endDate) {
      // Exclusive upper bound: midnight at the start of the day after endDate.
      queryBuilder.andWhere(
        `audit.created_at < (
          (CAST(:endDate AS date) + 1)::timestamp AT TIME ZONE :tz
        )`,
        { endDate, tz },
      );
    }
  }

  private applyCursorFilter(
    queryBuilder: DocumentAuditQueryBuilder,
    cursor?: string,
  ): void {
    if (!cursor) return;

    let decodedCursor: { id: string };

    try {
      decodedCursor = decodeCursor<{ id: string }>(cursor);
    } catch {
      throw new BadRequestException("Invalid cursor for document audits");
    }

    queryBuilder.andWhere(
      `(audit.created_at, audit.id) < (
        SELECT cursor_row.created_at, cursor_row.id
        FROM document_audits cursor_row
        WHERE cursor_row.id = CAST(:cursorId AS uuid)
      )`,
      { cursorId: decodedCursor.id },
    );
  }
}
