import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Brackets, EntityManager, Repository, SelectQueryBuilder } from "typeorm";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { decodeCursor, encodeCursor } from "../../../common/pagination/cursor";
import { PaginatedResponse } from "../../../common/pagination/paginated-response";
import { NOTIFICATION_FILTER_PERMISSIONS } from "../constants/notification-filter-permissions";
import { FindNotificationsQueryDto } from "../dto/find-notification-query.dto";
import { NotificationEntity } from "../entities/notification.entity";
import { NotificationAudience } from "../enum/notification.enum";
import { NotificationSortOrder } from "../enum/notification-sort-order.enum";
import { CreateNotificationInput } from "../types/create-notification.type";
import { NotificationAccessScope } from "../types/notification-access-scope";
import { NotificationFetchScope } from "../types/notification-fetcher.type";

interface NotificationCursor {
  id: string;
  sort: NotificationSortOrder;
  sortValue: string;
}

@Injectable()
export class NotificationRepository {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly repository: Repository<NotificationEntity>,
  ) {}

  async create(
    input: CreateNotificationInput,
    manager?: EntityManager,
  ): Promise<NotificationEntity> {
    const repository = manager
      ? manager.getRepository(NotificationEntity)
      : this.repository;

    const notification = repository.create({
      type: input.type,
      audience: input.audience,
      title: input.title,
      message: input.message,
      metadata: input.metadata ?? null,
      receiverId: input.receiverId ?? null,
      divisionId: input.divisionId ?? null,
      actorId: input.actorId ?? null,
    });

    return repository.save(notification);
  }

  async createMany(
    inputs: CreateNotificationInput[],
    manager?: EntityManager,
  ): Promise<NotificationEntity[]> {
    if (inputs.length === 0) {
      return [];
    }

    const repository = manager
      ? manager.getRepository(NotificationEntity)
      : this.repository;

    const notifications = inputs.map((input) =>
      repository.create({
        type: input.type,
        audience: input.audience,
        title: input.title,
        message: input.message,
        metadata: input.metadata ?? null,
        receiverId: input.receiverId ?? null,
        divisionId: input.divisionId ?? null,
        actorId: input.actorId ?? null,
      }),
    );

    return repository.save(notifications);
  }

  async findAll(
    query: FindNotificationsQueryDto,
    scope: NotificationFetchScope,
  ): Promise<PaginatedResponse<NotificationEntity>> {
    const {
      limit,
      type,
      unreadOnly,
      cursor,
      sort = NotificationSortOrder.NEWEST,
    } = query;

    // Prevent an empty audience scope from fetching every notification.
    if (scope.audiences.length === 0) {
      return {
        data: [],
        nextCursor: null,
      };
    }

    const queryBuilder = this.repository
      .createQueryBuilder("notification")
      .leftJoinAndSelect(
        "notification.reads",
        "notificationRead",
        "notificationRead.readerId = :readerId",
        { readerId: scope.userId },
      )
      .where(
        new Brackets((qb) => {
          scope.audiences.forEach((item, i) => {
            qb.orWhere(
              new Brackets((aq) => {
                aq.where(`notification.audience = :audience${i}`, {
                  [`audience${i}`]: item.audience,
                });

                if (item.receiverId) {
                  aq.andWhere(`notification.receiverId = :receiverId${i}`, {
                    [`receiverId${i}`]: item.receiverId,
                  });
                }

                if (item.divisionId) {
                  aq.andWhere(`notification.divisionId = :divisionId${i}`, {
                    [`divisionId${i}`]: item.divisionId,
                  });
                }
              }),
            );
          });
        }),
      )
      // Exclude notifications triggered by the authenticated user.
      .andWhere("notification.actorId IS DISTINCT FROM :actorId", {
        actorId: scope.userId,
      });

    if (type) {
      queryBuilder.andWhere("notification.type = :type", { type });
    }

    if (unreadOnly) {
      queryBuilder.andWhere("notificationRead.notificationId IS NULL");
    }

    if (cursor) {
      this.applyCursor(queryBuilder, cursor, sort);
    }

    this.applySorting(queryBuilder, sort);

    const notifications = await queryBuilder.take(limit + 1).getMany();

    const hasNextPage = notifications.length > limit;

    if (hasNextPage) {
      notifications.pop();
    }

    const lastNotification = notifications.at(-1);

    const nextCursor =
      hasNextPage && lastNotification
        ? encodeCursor<NotificationCursor>({
            id: lastNotification.id,
            sort,
            sortValue: lastNotification.createdAt.toISOString(),
          })
        : null;

    return {
      data: notifications,
      nextCursor,
    };
  }

  private applyCursor(
    queryBuilder: SelectQueryBuilder<NotificationEntity>,
    cursor: string,
    sort: NotificationSortOrder,
  ): void {
    let decoded: NotificationCursor;

    try {
      decoded = decodeCursor<NotificationCursor>(cursor);
    } catch {
      throw new BadRequestException("Invalid cursor for notifications");
    }

    if (
      !decoded ||
      typeof decoded.id !== "string" ||
      decoded.sort !== sort ||
      typeof decoded.sortValue !== "string" ||
      Number.isNaN(Date.parse(decoded.sortValue))
    ) {
      throw new BadRequestException("Invalid cursor for notifications");
    }

    const operator = sort === NotificationSortOrder.NEWEST ? "<" : ">";

    queryBuilder.andWhere(
      `(notification.createdAt, notification.id) ${operator} (
        (
          SELECT cursor_row.created_at
          FROM notifications cursor_row
          WHERE cursor_row.id = CAST(:cursorId AS uuid)
        ),
        CAST(:cursorId AS uuid)
      )`,
      { cursorId: decoded.id },
    );
  }

  private applySorting(
    queryBuilder: SelectQueryBuilder<NotificationEntity>,
    sort: NotificationSortOrder,
  ): void {
    switch (sort) {
      case NotificationSortOrder.NEWEST:
        queryBuilder
          .orderBy("notification.createdAt", "DESC")
          .addOrderBy("notification.id", "DESC");
        break;

      case NotificationSortOrder.OLDEST:
        queryBuilder
          .orderBy("notification.createdAt", "ASC")
          .addOrderBy("notification.id", "ASC");
        break;

      default:
        throw new BadRequestException("Unsupported notification sort order");
    }
  }

  async findAccessibleById(
    notificationId: string,
    scope: NotificationAccessScope,
  ): Promise<NotificationEntity | null> {
    const query = this.createAccessibleQuery(scope);

    if (!query) {
      return null;
    }

    return query
      .andWhere("notification.id = :notificationId", {
        notificationId,
      })
      .getOne();
  }

  createAccessibleQuery(
    scope: NotificationAccessScope,
  ): SelectQueryBuilder<NotificationEntity> | null {
    const { userId, role, divisionId } = scope;

    const allowedTypes = NOTIFICATION_FILTER_PERMISSIONS[role];

    if (!allowedTypes?.length) {
      return null;
    }

    const query = this.repository
      .createQueryBuilder("notification")
      .where("notification.type IN (:...allowedTypes)", {
        allowedTypes,
      });

    switch (role) {
      case Role.SuperAdmin:
      case Role.Admin:
        query.andWhere(
          new Brackets((qb) => {
            qb.where("notification.audience = :adminAudience", {
              adminAudience: NotificationAudience.ADMIN_AND_SUPER_ADMIN,
            }).orWhere(
              `(
              notification.audience = :userAudience
              AND notification.receiverId = :userId
            )`,
              {
                userAudience: NotificationAudience.USER,
                userId,
              },
            );
          }),
        );
        break;

      case Role.ReceiverOfficer:
        query.andWhere(
          `(
          notification.audience = :userAudience
          AND notification.receiverId = :userId
        )`,
          {
            userAudience: NotificationAudience.USER,
            userId,
          },
        );
        break;

      case Role.Division:
        if (!divisionId) {
          return null;
        }

        query.andWhere(
          `(
          notification.audience = :divisionAudience
          AND notification.divisionId = :divisionId
        )`,
          {
            divisionAudience: NotificationAudience.DIVISION,
            divisionId,
          },
        );
        break;

      default:
        return null;
    }

    return query;
  }

  async hasUnread(scope: NotificationAccessScope): Promise<boolean> {
    const accessibleQuery = this.createAccessibleQuery(scope);

    if (!accessibleQuery) {
      return false;
    }

    const { userId } = scope;

    const result = await accessibleQuery
      .select("1")
      .andWhere(
        `
        NOT EXISTS (
          SELECT 1
          FROM notification_on_read notification_read
          WHERE notification_read.notification_id = notification.id
            AND notification_read.reader_id = :readerId
        )
      `,
        { readerId: userId },
      )
      .limit(1)
      .getRawOne();

    return !!result;
  }
}
