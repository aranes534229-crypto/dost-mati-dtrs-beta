import { Test, TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { FileDeletionStore } from "./file-deletion.store";
import { FileDeletionEntity } from "./entities/file-deletion.entity";

describe("FileDeletionStore", () => {
  let store: FileDeletionStore;
  let dataSource: {
    manager: EntityManager;
    query: jest.Mock;
  };
  let mockManager: EntityManager;

  beforeEach(async () => {
    mockManager = {} as EntityManager;

    dataSource = {
      manager: mockManager,
      query: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FileDeletionStore,
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    store = module.get<FileDeletionStore>(FileDeletionStore);
  });

  describe("enqueue", () => {
    it("should insert a FileDeletionEntity with objectKey and nextAttemptAt", async () => {
      const objectKey = "incoming/2024/01/test.pdf";
      const delayMs = 900_000; // 15 minutes

      const mockInsertResult = {
        identifiers: [{ id: "job-uuid-123" }],
      };
      dataSource.manager.insert = jest.fn().mockResolvedValue(mockInsertResult);

      const jobId = await store.enqueue(mockManager, objectKey, delayMs);

      expect(dataSource.manager.insert).toHaveBeenCalledWith(FileDeletionEntity, {
        objectKey,
        nextAttemptAt: expect.any(Number), // Date.now() + delayMs
      });
      expect(jobId).toBe("job-uuid-123");
    });

    it("should use delayMs = 0 as default", async () => {
      const objectKey = "incoming/2024/01/test.pdf";

      const mockInsertResult = {
        identifiers: [{ id: "job-uuid-456" }],
      };
      dataSource.manager.insert = jest.fn().mockResolvedValue(mockInsertResult);

      const jobId = await store.enqueue(mockManager, objectKey);

      expect(dataSource.manager.insert).toHaveBeenCalledWith(FileDeletionEntity, {
        objectKey,
        nextAttemptAt: expect.any(Number), // Date.now() + 0
      });
      expect(jobId).toBe("job-uuid-456");
    });

    it("should return the generated UUID", async () => {
      const mockInsertResult = {
        identifiers: [{ id: "custom-job-id" }],
      };
      dataSource.manager.insert = jest.fn().mockResolvedValue(mockInsertResult);

      const jobId = await store.enqueue(mockManager, "test.pdf", 1000);
      expect(jobId).toBe("custom-job-id");
    });
  });

  describe("cancel", () => {
    it("should delete the FileDeletionEntity by id", async () => {
      dataSource.manager.delete = jest.fn().mockResolvedValue({ affected: 1 });

      await store.cancel(mockManager, "job-123");

      expect(dataSource.manager.delete).toHaveBeenCalledWith(FileDeletionEntity, { id: "job-123" });
    });

    it("should not throw if entity does not exist", async () => {
      dataSource.manager.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(store.cancel(mockManager, "non-existent")).resolves.not.toThrow();
    });
  });

  describe("claim", () => {
    it("should execute the claim query with correct parameters", async () => {
      const limit = 50;
      const leaseMs = 300_000; // 5 minutes
      const now = Date.now();

      const mockRows = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 1 },
        { id: "job-2", objectKey: "incoming/2024/01/file2.pdf", attempts: 2 },
      ];
      dataSource.query.mockResolvedValue([mockRows, 2]);

      const result = await store.claim(limit, leaseMs);

      expect(dataSource.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE file_deletion_jobs"),
        [now + leaseMs, now, limit],
      );
      expect(result).toEqual(mockRows);
    });

    it("should return empty array when no rows are due", async () => {
      dataSource.query.mockResolvedValue([[], 0]);

      const result = await store.claim(50, 300_000);

      expect(result).toEqual([]);
    });

    it("should handle different query return formats", async () => {
      // Some pg drivers return just rows, others return [rows, count]
      const mockRows = [{ id: "job-1", objectKey: "test.pdf", attempts: 1 }];

      dataSource.query.mockResolvedValue(mockRows); // Direct array return

      const result = await store.claim(50, 300_000);
      expect(result).toEqual(mockRows);
    });

    it("should set next_attempt_at to now + leaseMs and increment attempts", async () => {
      dataSource.query.mockResolvedValue([[], 0]);

      await store.claim(10, 5000);

      const queryCall = dataSource.query.mock.calls[0];
      const sql = queryCall[0];
      const params = queryCall[1];

      expect(sql).toContain("SET next_attempt_at = $1");
      expect(sql).toContain("attempts = attempts + 1");
      expect(params[0]).toBeCloseTo(Date.now() + 5000, -2); // now + leaseMs
      expect(params[1]).toBeCloseTo(Date.now(), -2); // now
      expect(params[2]).toBe(10); // limit
    });

    it("should only claim rows where failed_at IS NULL", async () => {
      dataSource.query.mockResolvedValue([[], 0]);

      await store.claim(50, 300_000);

      const sql = dataSource.query.mock.calls[0][0];
      expect(sql).toContain("failed_at IS NULL");
    });

    it("should only claim rows where next_attempt_at <= now", async () => {
      dataSource.query.mockResolvedValue([[], 0]);

      await store.claim(50, 300_000);

      const sql = dataSource.query.mock.calls[0][0];
      expect(sql).toContain("next_attempt_at <= $2");
    });

    it("should order by next_attempt_at and use FOR UPDATE SKIP LOCKED", async () => {
      dataSource.query.mockResolvedValue([[], 0]);

      await store.claim(50, 300_000);

      const sql = dataSource.query.mock.calls[0][0];
      expect(sql).toContain("ORDER BY next_attempt_at");
      expect(sql).toContain("FOR UPDATE SKIP LOCKED");
    });
  });

  describe("complete", () => {
    it("should delete the entity by id", async () => {
      dataSource.manager.delete = jest.fn().mockResolvedValue({ affected: 1 });

      await store.complete("job-123");

      expect(dataSource.manager.delete).toHaveBeenCalledWith(FileDeletionEntity, { id: "job-123" });
    });

    it("should not throw if entity already deleted", async () => {
      dataSource.manager.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(store.complete("already-done")).resolves.not.toThrow();
    });
  });

  describe("fail", () => {
    const now = Date.now();

    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(now);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("should update lastError, nextAttemptAt with exponential backoff", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      await store.fail("job-1", 1, "S3 error", 8);

      const updateCall = dataSource.manager.update.mock.calls[0];
      expect(updateCall[0]).toBe(FileDeletionEntity);
      expect(updateCall[1]).toEqual({ id: "job-1" });

      const updateData = updateCall[2];
      expect(updateData.lastError).toBe("S3 error");
      expect(updateData.nextAttemptAt).toBe(now + 60_000); // 2^1 * 30000 = 60000
      expect(updateData.failedAt).toBeUndefined();
    });

    it("should cap backoff at 1 hour (60 * 60_000)", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      // attempt 8: 2^8 * 30000 = 7680000 > 3600000, should cap at 3600000
      await store.fail("job-1", 8, "Error", 8);

      const updateData = dataSource.manager.update.mock.calls[0][2];
      expect(updateData.nextAttemptAt).toBe(now + 3_600_000); // 1 hour cap
    });

    it("should set failedAt when attempts >= maxAttempts", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      await store.fail("job-1", 8, "Error after max retries", 8);

      const updateData = dataSource.manager.update.mock.calls[0][2];
      expect(updateData.failedAt).toBe(now);
    });

    it("should NOT set failedAt when attempts < maxAttempts", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      await store.fail("job-1", 3, "Temporary error", 8);

      const updateData = dataSource.manager.update.mock.calls[0][2];
      expect(updateData.failedAt).toBeUndefined();
    });

    it("should truncate error message to 1000 characters", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      const longError = "x".repeat(1500);
      await store.fail("job-1", 1, longError, 8);

      const updateData = dataSource.manager.update.mock.calls[0][2];
      expect(updateData.lastError).toHaveLength(1000);
      expect(updateData.lastError).toBe("x".repeat(1000));
    });

    it("should handle null error message", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      await store.fail("job-1", 1, "", 8);

      const updateData = dataSource.manager.update.mock.calls[0][2];
      expect(updateData.lastError).toBe("");
    });

    it("should calculate correct backoff for different attempt numbers", async () => {
      dataSource.manager.update = jest.fn().mockResolvedValue({ affected: 1 });

      // attempt 0: 2^0 * 30000 = 30000
      await store.fail("job-1", 0, "Error", 8);
      expect(dataSource.manager.update.mock.calls[0][2].nextAttemptAt).toBe(now + 30_000);

      // attempt 1: 2^1 * 30000 = 60000
      await store.fail("job-2", 1, "Error", 8);
      expect(dataSource.manager.update.mock.calls[1][2].nextAttemptAt).toBe(now + 60_000);

      // attempt 2: 2^2 * 30000 = 120000
      await store.fail("job-3", 2, "Error", 8);
      expect(dataSource.manager.update.mock.calls[2][2].nextAttemptAt).toBe(now + 120_000);

      // attempt 3: 2^3 * 30000 = 240000
      await store.fail("job-4", 3, "Error", 8);
      expect(dataSource.manager.update.mock.calls[3][2].nextAttemptAt).toBe(now + 240_000);

      // attempt 4: 2^4 * 30000 = 480000
      await store.fail("job-5", 4, "Error", 8);
      expect(dataSource.manager.update.mock.calls[4][2].nextAttemptAt).toBe(now + 480_000);

      // attempt 5: 2^5 * 30000 = 960000
      await store.fail("job-6", 5, "Error", 8);
      expect(dataSource.manager.update.mock.calls[5][2].nextAttemptAt).toBe(now + 960_000);

      // attempt 6: 2^6 * 30000 = 1920000
      await store.fail("job-7", 6, "Error", 8);
      expect(dataSource.manager.update.mock.calls[6][2].nextAttemptAt).toBe(now + 1_920_000);

      // attempt 7: 2^7 * 30000 = 3840000 > 3600000, capped
      await store.fail("job-8", 7, "Error", 8);
      expect(dataSource.manager.update.mock.calls[7][2].nextAttemptAt).toBe(now + 3_600_000);
    });
  });
});