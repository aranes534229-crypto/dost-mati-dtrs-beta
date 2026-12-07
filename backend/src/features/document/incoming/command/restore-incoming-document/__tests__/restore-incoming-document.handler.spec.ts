import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { RestoreIncomingDocumentCommand } from "../restore-incoming-document.command";
import { RestoreIncomingDocumentHandler } from "../restore-incoming-document.handler";

jest.mock("uuid", () => ({
  v4: jest.fn(() => `uuid-${Math.random().toString(36).slice(2)}`),
}));

describe("RestoreIncomingDocumentHandler", () => {
  let handler: RestoreIncomingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findForUpdate: jest.Mock };
  let incomingWriteRepository: { restore: jest.Mock };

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
      }),
    };

    incomingWriteRepository = {
      restore: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestoreIncomingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
      ],
    }).compile();

    handler = module.get<RestoreIncomingDocumentHandler>(RestoreIncomingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ incomingDocumentId: string }> = {}) => {
    return new RestoreIncomingDocumentCommand(overrides.incomingDocumentId ?? "doc-123");
  };

  describe("execute", () => {
    it("should successfully restore an archived incoming document", async () => {
      const command = createCommand();
      const result = await handler.execute(command);

      expect(result).toBe(true);
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(incomingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(incomingWriteRepository.restore).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
    });

    it("should throw NotFoundException when document does not exist", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);

      expect(incomingWriteRepository.restore).not.toHaveBeenCalled();
    });

    it("should throw ConflictException when document is not archived", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        archived_at: null,
        archived_by_id: null,
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);

      expect(incomingWriteRepository.restore).not.toHaveBeenCalled();
    });

    it("should allow restore when document has archived_at but no archived_by_id (only archived_at is checked)", async () => {
      // The handler only checks archived_at, not archived_by_id
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        archived_at: new Date(),
        archived_by_id: null,
      });

      const command = createCommand();
      const result = await handler.execute(command);

      expect(result).toBe(true);
      expect(incomingWriteRepository.restore).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
    });

    it("should throw ConflictException when restore operation fails", async () => {
      incomingWriteRepository.restore.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });

    it("should open a transaction and execute the restore within it", async () => {
      const command = createCommand();
      await handler.execute(command);

      // Verify transaction callback was called with a manager
      expect(dataSource.transaction).toHaveBeenCalledWith(expect.any(Function));
    });

    it("should validate archived_at is set before attempting restore", async () => {
      // If archived_at is not set, it should throw ConflictException
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        archived_at: null,
        archived_by_id: "user-456",
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });
  });
});