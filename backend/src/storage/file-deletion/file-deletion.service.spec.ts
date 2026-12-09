import { Test, TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { S3Service } from "../s3/s3.service";
import { FileDeletionJobService } from "./file-deletion.service";
import { FileDeletionStore } from "./file-deletion.store";

jest.mock("uuid", () => ({
  v4: jest.fn(() => `uuid-${Math.random().toString(36).slice(2)}`),
}));

describe("FileDeletionService", () => {
  let service: FileDeletionJobService;
  let dataSource: { manager: EntityManager; transaction: jest.Mock };
  let store: { enqueue: jest.Mock; cancel: jest.Mock };
  let s3Service: { delete: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      manager: {} as EntityManager,
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
          cb({} as EntityManager),
        ),
    };

    store = {
      enqueue: jest.fn().mockResolvedValue("job-123"),
      cancel: jest.fn().mockResolvedValue(undefined),
    };

    s3Service = {
      delete: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FileDeletionJobService,
        { provide: DataSource, useValue: dataSource },
        { provide: FileDeletionStore, useValue: store },
        { provide: S3Service, useValue: s3Service },
      ],
    }).compile();

    service = module.get<FileDeletionJobService>(FileDeletionJobService);
  });

  describe("protectUpload", () => {
    it("should enqueue a deletion job with ORPHAN_GRACE_MS delay", async () => {
      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = await service.protectUpload(objectKey);

      expect(store.enqueue).toHaveBeenCalledWith(
        dataSource.manager,
        objectKey,
        FileDeletionJobService.ORPHAN_GRACE_MS,
      );
      expect(jobId).toBe("job-123");
    });

    it("should return the job id from the store", async () => {
      store.enqueue.mockResolvedValue("custom-job-id");
      const jobId = await service.protectUpload("test.pdf");
      expect(jobId).toBe("custom-job-id");
    });
  });

  describe("confirmUpload", () => {
    it("should cancel the safety net job within the transaction", async () => {
      const mockManager = {} as EntityManager;
      const jobId = "job-123";

      await service.confirmUpload(mockManager, jobId);

      expect(store.cancel).toHaveBeenCalledWith(mockManager, jobId);
    });

    it("should propagate errors from the store", async () => {
      const mockManager = {} as EntityManager;
      store.cancel.mockRejectedValue(new Error("Cancel failed"));

      await expect(service.confirmUpload(mockManager, "job-123")).rejects.toThrow(
        "Cancel failed",
      );
    });
  });

  describe("cleanupFailedUpload", () => {
    it("should delete the S3 object and cancel the safety net when upload was attempted", async () => {
      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = "job-123";

      await service.cleanupFailedUpload(objectKey, jobId, true);

      expect(s3Service.delete).toHaveBeenCalledWith(objectKey);
      expect(store.cancel).toHaveBeenCalledWith(dataSource.manager, jobId);
    });

    it("should only cancel the safety net when upload was not attempted", async () => {
      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = "job-123";

      await service.cleanupFailedUpload(objectKey, jobId, false);

      expect(s3Service.delete).not.toHaveBeenCalled();
      expect(store.cancel).toHaveBeenCalledWith(dataSource.manager, jobId);
    });

    it("should default to uploadAttempted = true when not specified", async () => {
      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = "job-123";

      await service.cleanupFailedUpload(objectKey, jobId);

      expect(s3Service.delete).toHaveBeenCalledWith(objectKey);
    });

    it("should log and swallow S3 delete errors (cancel is NOT called if delete fails)", async () => {
      // The service uses NestJS Logger, not console.warn
      // We can't easily test the logger output without injecting a mock logger
      s3Service.delete.mockRejectedValue(new Error("S3 delete failed"));

      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = "job-123";

      await service.cleanupFailedUpload(objectKey, jobId, true);

      expect(s3Service.delete).toHaveBeenCalledWith(objectKey);
      // store.cancel is inside the try block, so it's NOT called if delete throws
      expect(store.cancel).not.toHaveBeenCalled();
    });

    it("should log and swallow store cancel errors", async () => {
      s3Service.delete.mockResolvedValue(undefined);
      store.cancel.mockRejectedValue(new Error("Cancel failed"));

      const objectKey = "incoming/2024/01/test.pdf";
      const jobId = "job-123";

      await service.cleanupFailedUpload(objectKey, jobId, true);

      expect(s3Service.delete).toHaveBeenCalledWith(objectKey);
      expect(store.cancel).toHaveBeenCalledWith(dataSource.manager, jobId);
    });

    it("should never throw - best effort cleanup", async () => {
      s3Service.delete.mockRejectedValue(new Error("S3 error"));
      store.cancel.mockRejectedValue(new Error("Store error"));

      await expect(
        service.cleanupFailedUpload("test.pdf", "job-123"),
      ).resolves.not.toThrow();
    });
  });
});
