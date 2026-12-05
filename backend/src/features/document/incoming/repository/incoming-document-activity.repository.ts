import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { decodeCursor, encodeCursor } from "../../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../../common/pagination/paginated-response";
import { FindIncomingDocumentActivitiesQueryDto } from "../dto/find-incoming-document-activities-query.dto";
import { IncomingDocumentActivityEntity } from "../entities/incoming-document-activity.entity";
import { CreateIncomingDocumentActivity } from "../types/incoming-document-activity.type";

interface IncomingDocumentActivityCursor {
  id: string;
  createdAt: string;
}

@Injectable()
export class IncomingDocumentActivityRepository {
  constructor(
    @InjectRepository(IncomingDocumentActivityEntity)
    private readonly repository: Repository<IncomingDocumentActivityEntity>,
  ) {}

  async createMany(
    manager: EntityManager,
    data: CreateIncomingDocumentActivity[],
  ): Promise<void> {
    if (data.length === 0) {
      return;
    }

    await manager.getRepository(IncomingDocumentActivityEntity).insert(
      data.map((item) => ({
        incomingDocumentId: item.incomingDocumentId,
        actorId: item.actorId,
        activityType: item.activityType,
        description: item.description,
        metadata: item.metadata ?? {},
      })),
    );
  }

  async findAllByIncomingDocumentId(
    incomingDocumentId: string,
    query: FindIncomingDocumentActivitiesQueryDto,
  ): Promise<PaginatedResponse<IncomingDocumentActivityEntity>> {
    const { limit, cursor } = query;

    const queryBuilder = this.repository
      .createQueryBuilder("activity")
      .leftJoinAndSelect("activity.actor", "actor")
      .where("activity.incomingDocumentId = :incomingDocumentId", {
        incomingDocumentId,
      });

    if (cursor) {
      this.applyCursor(queryBuilder, cursor);
    }

    queryBuilder.orderBy("activity.createdAt", "DESC").addOrderBy("activity.id", "DESC");

    const activities = await queryBuilder.limit(limit + 1).getMany();

    const hasNextPage = activities.length > limit;

    if (hasNextPage) {
      activities.pop();
    }

    const lastActivity = activities.at(-1);

    const nextCursor =
      hasNextPage && lastActivity
        ? encodeCursor<IncomingDocumentActivityCursor>({
            id: lastActivity.id,
            createdAt: lastActivity.createdAt.toISOString(),
          })
        : null;

    return {
      data: activities,
      nextCursor,
    };
  }

  private applyCursor(
    queryBuilder: ReturnType<
      Repository<IncomingDocumentActivityEntity>["createQueryBuilder"]
    >,
    cursor: string,
  ): void {
    let decoded: IncomingDocumentActivityCursor;

    try {
      decoded = decodeCursor<IncomingDocumentActivityCursor>(cursor);
    } catch {
      throw new BadRequestException("Invalid cursor for incoming document activities");
    }

    if (
      !decoded ||
      typeof decoded.id !== "string" ||
      typeof decoded.createdAt !== "string" ||
      !Number.isFinite(Date.parse(decoded.createdAt))
    ) {
      throw new BadRequestException("Invalid cursor for incoming document activities");
    }

    queryBuilder.andWhere(
      `(activity.createdAt, activity.id) < (
        (
          SELECT cursor_activity.created_at
          FROM incoming_document_activities cursor_activity
          WHERE cursor_activity.id = CAST(:cursorId AS uuid)
        ),
        CAST(:cursorId AS uuid)
      )`,
      {
        cursorId: decoded.id,
      },
    );
  }
}
