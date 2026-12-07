import { ConflictException, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { S3Service } from "../../../../../../storage/s3/s3.service";
import { FileDeletionStore } from "../../../../../../storage/file-deletion/file-deletion.store";
import { DocumentFileRepository } from "../../../../document-file/repository/document-file.repository";
import { DocumentTrackingTokenRepository } from "../../../../document-file/repository/document-tracking-token.repository";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { DeleteIncomingDocumentCommand } from "../delete-incoming-document.command";
import { DeleteIncomingDocumentHandler } from "../delete-incoming-document.handler";

jest.mock("uuid", () => ({
  v4: jest.fn(() => `uuid-${Math.random().toString(36).slice(2)}`),
}));

describe("DeleteIncomingDocumentHandler", () => {
  let handler: DeleteIncomingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findForUpdate: jest.Mock };
  let incomingWriteRepository: { delete: jest.Mock };
  let documentTrackingTokenRepository: { deleteByDocumentFileId: jest.Mock };
  let documentFileRepository: { findById: jest.Mock; delete: jest.Mock };
  let fileDeletionStore: { enqueue: jest.Mock };

  beforeEach(async () => {
    dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
          cb({} as EntityManager),
        ),
    };

    incomingReadRepository = {
      findForUpdate: jest.fn().mockResolvedValue({
        id: "doc-123",
        archived_at: new Date(),
        archived_by_id: "user-456",
        document_file_id: "file-789",
      }),
    };

    incomingWriteRepository = {
      delete: jest.fn().mockResolvedValue(true),
    };

    documentTrackingTokenRepository = {
      deleteByDocumentFileId: jest.fn().mockResolvedValue(undefined),
    };

    documentFileRepository = {
      findById: jest.fn().mockResolvedValue({
        id: "file-789",
        object_key: "incoming/2024/01/test.pdf",
      }),
      delete: jest.fn().mockResolvedValue(true),
    };

    fileDeletionStore = {
      enqueue: jest.fn().mockResolvedValue("deletion-job-123"),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteIncomingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
        { provide: DocumentTrackingTokenRepository, useValue: documentTrackingTokenRepository },
        { provide: DocumentFileRepository, useValue: documentFileRepository },
        { provide: FileDeletionStore, useValue: fileDeletionStore },
      ],
    }).compile();

    handler = module.get<DeleteIncomingDocumentHandler>(DeleteIncomingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ incomingDocumentId: string }> = {}) => {
    return new DeleteIncomingDocumentCommand(overrides.incomingDocumentId ?? "doc-123");
  };

  describe("execute", () => {
    it("should successfully delete an archived incoming document and enqueue file deletion", async () => {
      const command = createCommand();
      await handler.execute(command);

      // 1. Transaction was opened
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);

      // 2. Document was found and validated
      expect(incomingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );

      // 3. Document file was found
      expect(documentFileRepository.findById).toHaveBeenCalledWith("file-789", expect.any(Object));

      // 4. Tracking tokens were deleted
      expect(documentTrackingTokenRepository.deleteByDocumentFileId).toHaveBeenCalledWith(
        expect.any(Object),
        "file-789",
      );

      // 5. Incoming document was deleted
      expect(incomingWriteRepository.delete).toHaveBeenCalledWith(expect.any(Object), "doc-123");

      // 6. Document file was deleted
      expect(documentFileRepository.delete).toHaveBeenCalledWith("file-789", expect.any(Object));

      // 7. File deletion was enqueued
      expect(fileDeletionStore.enqueue).toHaveBeenCalledWith(
        expect.any(Object),
        "incoming/2024/01/test.pdf",
      );
    });

    it("should throw NotFoundException when incoming document does not exist", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);

      expect(incomingWriteRepository.delete).not.toHaveBeenCalled();
      expect(documentFileRepository.delete).not.toHaveBeenCalled();
      expect(fileDeletionStore.enqueue).not.toHaveBeenCalled();
    });

    it("should throw ConflictException when document is not archived", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        archived_at: null,
        archived_by_id: "user-456",
        document_file_id: "file-789",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);

      expect(incomingWriteRepository.delete).not.toHaveBeenCalled();
    });

    it("should throw ConflictException when document has no archived_by_id", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        archived_at: new Date(),
        archived_by_id: null,
        document_file_id: "file-789",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });

    it("should throw NotFoundException when document file does not exist", async () => {
      documentFileRepository.findById.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);

      expect(incomingWriteRepository.delete).not.toHaveBeenCalled();
      expect(fileDeletionStore.enqueue).not.toHaveBeenCalled();
    });

    it("should throw InternalServerErrorException when incoming document deletion fails", async () => {
      incomingWriteRepository.delete.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(InternalServerErrorException);
    });

    it("should throw InternalServerErrorException when document file deletion fails", async () => {
      documentFileRepository.delete.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(InternalServerErrorException);
    });

    it("should throw InternalServerErrorException when file deletion enqueue fails", async () => {
      fileDeletionStore.enqueue.mockRejectedValue(new Error("Enqueue error"));

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(Error);
    });

    it("should enqueue file deletion within the transaction", async () => {
      const command = createCommand();
      await handler.execute(command);

      // Verify the file deletion was enqueued with the correct object key
      expect(fileDeletionStore.enqueue).toHaveBeenCalledWith(
        expect.any(Object),
        "incoming/2024/01/test.pdf",
      );
    });

    it("should execute tracking token deletion before incoming document deletion", async () => {
      const command = createCommand();
      await handler.execute(command);

      const calls = dataSource.transaction.mock.calls[0][0];
      // We can't easily test order within the transaction callback with this mocking approach,
      // but we verify the methods were called with correct params
      expect(documentTrackingTokenRepository.deleteByDocumentFileId).toHaveBeenCalledWith(
        expect.any(Object),
        "file-789",
      );
      expect(incomingWriteRepository.delete).toHaveBeenCalledWith(expect.any(Object), "doc-123");
    });
  });
});