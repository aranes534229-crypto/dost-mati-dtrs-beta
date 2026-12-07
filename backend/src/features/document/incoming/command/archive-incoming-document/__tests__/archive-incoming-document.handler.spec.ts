import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";
import { IncomingDocumentStatus } from "../../../entities/incoming-document-entity";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { IncomingDocumentsWriteRepository } from "../../../repository/incoming-document-repository/active/incoming-document.write.repository";
import { ArchiveIncomingDocumentCommand } from "../archive-incoming-document.command";
import { ArchiveIncomingDocumentHandler } from "../arhive-incoming-document.handler";

jest.mock("uuid", () => ({
  v4: jest.fn(() => `uuid-${Math.random().toString(36).slice(2)}`),
}));

describe("ArchiveIncomingDocumentHandler", () => {
  let handler: ArchiveIncomingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let incomingReadRepository: { findForUpdate: jest.Mock };
  let incomingWriteRepository: { archive: jest.Mock };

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
        status: IncomingDocumentStatus.COMPLETE,
        archived_at: null,
      }),
    };

    incomingWriteRepository = {
      archive: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArchiveIncomingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: IncomingDocumentsWriteRepository, useValue: incomingWriteRepository },
      ],
    }).compile();

    handler = module.get<ArchiveIncomingDocumentHandler>(ArchiveIncomingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ incomingDocumentId: string; archivedBy: string }> = {}) => {
    return new ArchiveIncomingDocumentCommand(
      overrides.incomingDocumentId ?? "doc-123",
      overrides.archivedBy ?? "user-456",
    );
  };

  describe("execute", () => {
    it("should successfully archive a completed incoming document", async () => {
      const command = createCommand();
      await handler.execute(command);

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(incomingReadRepository.findForUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        "doc-123",
      );
      expect(incomingWriteRepository.archive).toHaveBeenCalledWith(
        "doc-123",
        "user-456",
        expect.any(Object),
      );
    });

    it("should throw NotFoundException when document does not exist", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue(null);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);

      expect(incomingWriteRepository.archive).not.toHaveBeenCalled();
    });

    it("should throw ConflictException when document is not completed", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.PENDING,
        archived_at: null,
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);

      expect(incomingWriteRepository.archive).not.toHaveBeenCalled();
    });

    it("should throw ConflictException when document is already archived", async () => {
      incomingReadRepository.findForUpdate.mockResolvedValue({
        id: "doc-123",
        status: IncomingDocumentStatus.COMPLETE,
        archived_at: new Date(),
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);

      expect(incomingWriteRepository.archive).not.toHaveBeenCalled();
    });

    it("should pass the correct archivedBy user ID to the write repository", async () => {
      const command = createCommand({ archivedBy: "specific-user-789" });
      await handler.execute(command);

      expect(incomingWriteRepository.archive).toHaveBeenCalledWith(
        "doc-123",
        "specific-user-789",
        expect.any(Object),
      );
    });

    it("should open a transaction and execute the archive within it", async () => {
      const command = createCommand();
      await handler.execute(command);

      // Verify transaction callback was called with a manager
      expect(dataSource.transaction).toHaveBeenCalledWith(expect.any(Function));
    });
  });
});