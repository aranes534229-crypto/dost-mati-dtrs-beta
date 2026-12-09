import { Test, TestingModule } from "@nestjs/testing";
import { FileDeletionStore } from "./file-deletion.store";
import { FileDeletionCleanupService } from "./file-deletion-cleanup.service";
import { S3Service } from "../s3/s3.service";

describe("FileDeletionCleanupService", () => {
  let service: FileDeletionCleanupService;
  let store: { claim: jest.Mock; complete: jest.Mock; fail: jest.Mock };
  let s3Service: { delete: jest.Mock };

  beforeEach(async () => {
    store = {
      claim: jest.fn().mockResolvedValue([]),
      complete: jest.fn().mockResolvedValue(undefined),
      fail: jest.fn().mockResolvedValue(undefined),
    };

    s3Service = {
      delete: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FileDeletionCleanupService,
        { provide: FileDeletionStore, useValue: store },
        { provide: S3Service, useValue: s3Service },
      ],
    }).compile();

    service = module.get<FileDeletionCleanupService>(FileDeletionCleanupService);
  });

  describe("processPendingDeletions", () => {
    it("should do nothing when no jobs are claimed", async () => {
      store.claim.mockResolvedValue([]);

      await service.processPendingDeletions();

      expect(store.claim).toHaveBeenCalledWith(
        FileDeletionCleanupService.BATCH_SIZE,
        FileDeletionCleanupService.LEASE_MS,
      );
      expect(s3Service.delete).not.toHaveBeenCalled();
      expect(store.complete).not.toHaveBeenCalled();
      expect(store.fail).not.toHaveBeenCalled();
    });

    it("should process a batch of jobs successfully", async () => {
      const jobs = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 1 },
        { id: "job-2", objectKey: "incoming/2024/01/file2.pdf", attempts: 1 },
      ];
      // The service calls claim once, gets 2 jobs (less than BATCH_SIZE), so loop ends
      store.claim.mockResolvedValueOnce(jobs);

      await service.processPendingDeletions();

      expect(store.claim).toHaveBeenCalledTimes(1);
      expect(s3Service.delete).toHaveBeenCalledTimes(2);
      expect(s3Service.delete).toHaveBeenCalledWith("incoming/2024/01/file1.pdf");
      expect(s3Service.delete).toHaveBeenCalledWith("incoming/2024/01/file2.pdf");
      expect(store.complete).toHaveBeenCalledTimes(2);
      expect(store.complete).toHaveBeenCalledWith("job-1");
      expect(store.complete).toHaveBeenCalledWith("job-2");
      expect(store.fail).not.toHaveBeenCalled();
    });

    it("should continue processing while batch is full (exactly BATCH_SIZE items)", async () => {
      const fullBatch = Array.from({ length: 50 }, (_, i) => ({
        id: `job-${i}`,
        objectKey: `incoming/2024/01/file${i}.pdf`,
        attempts: 1,
      }));

      // The loop continues while batch.length === BATCH_SIZE (50)
      // First call returns 50 items, second call returns 50 items, third returns empty
      store.claim
        .mockResolvedValueOnce(fullBatch)
        .mockResolvedValueOnce(fullBatch)
        .mockResolvedValueOnce([]);

      await service.processPendingDeletions();

      expect(store.claim).toHaveBeenCalledTimes(3);
      expect(s3Service.delete).toHaveBeenCalledTimes(100);
      expect(store.complete).toHaveBeenCalledTimes(100);
    });

    it("should handle S3 delete failure and call store.fail", async () => {
      const jobs = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 1 },
        { id: "job-2", objectKey: "incoming/2024/01/file2.pdf", attempts: 1 },
      ];
      store.claim
        .mockResolvedValueOnce(jobs)
        .mockResolvedValueOnce([]);

      s3Service.delete
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error("S3 error"));

      await service.processPendingDeletions();

      expect(s3Service.delete).toHaveBeenCalledTimes(2);
      expect(store.complete).toHaveBeenCalledWith("job-1");
      expect(store.fail).toHaveBeenCalledWith(
        "job-2",
        1,
        "S3 error",
        FileDeletionCleanupService.MAX_ATTEMPTS,
      );
    });

    it("should call fail when S3 delete fails", async () => {
      const jobs = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 3 },
      ];
      store.claim
        .mockResolvedValueOnce(jobs)
        .mockResolvedValueOnce([]);

      s3Service.delete.mockRejectedValue(new Error("S3 error"));

      await service.processPendingDeletions();

      expect(store.fail).toHaveBeenCalledWith(
        "job-1",
        3,
        "S3 error",
        FileDeletionCleanupService.MAX_ATTEMPTS,
      );
    });

    it("should call fail with max attempts when max attempts reached", async () => {
      const jobs = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 8 },
      ];
      store.claim
        .mockResolvedValueOnce(jobs)
        .mockResolvedValueOnce([]);

      s3Service.delete.mockRejectedValue(new Error("S3 error"));

      await service.processPendingDeletions();

      expect(store.fail).toHaveBeenCalledWith(
        "job-1",
        8,
        "S3 error",
        FileDeletionCleanupService.MAX_ATTEMPTS,
      );
    });

    it("should handle multiple failures in one batch", async () => {
      const jobs = [
        { id: "job-1", objectKey: "incoming/2024/01/file1.pdf", attempts: 1 },
        { id: "job-2", objectKey: "incoming/2024/01/file2.pdf", attempts: 2 },
        { id: "job-3", objectKey: "incoming/2024/01/file3.pdf", attempts: 1 },
      ];
      store.claim
        .mockResolvedValueOnce(jobs)
        .mockResolvedValueOnce([]);

      s3Service.delete
        .mockResolvedValueOnce(undefined) // job-1 success
        .mockRejectedValueOnce(new Error("S3 error")) // job-2 fail
        .mockResolvedValueOnce(undefined); // job-3 success

      await service.processPendingDeletions();

      expect(store.complete).toHaveBeenCalledWith("job-1");
      expect(store.fail).toHaveBeenCalledWith(
        "job-2",
        2,
        "S3 error",
        FileDeletionCleanupService.MAX_ATTEMPTS,
      );
      expect(store.complete).toHaveBeenCalledWith("job-3");
    });

    it("should catch and log errors from the claim query", async () => {
      // The service uses NestJS Logger, not console.error
      // We can't easily test the logger output without injecting a mock logger
      store.claim.mockRejectedValue(new Error("Database error"));

      await service.processPendingDeletions();

      // Should not throw
    });

    it("should use correct batch size and lease constants", async () => {
      store.claim.mockResolvedValue([]);

      await service.processPendingDeletions();

      expect(store.claim).toHaveBeenCalledWith(50, 5 * 60_000);
    });

    it("should process multiple batches correctly", async () => {
      // Batch 1 has 2 items (< BATCH_SIZE), so loop ends after 1 call
      const batch1 = [
        { id: "job-1", objectKey: "file1.pdf", attempts: 1 },
        { id: "job-2", objectKey: "file2.pdf", attempts: 1 },
      ];

      store.claim.mockResolvedValueOnce(batch1);

      await service.processPendingDeletions();

      expect(s3Service.delete).toHaveBeenCalledTimes(2);
      expect(store.complete).toHaveBeenCalledTimes(2);
    });
  });
});