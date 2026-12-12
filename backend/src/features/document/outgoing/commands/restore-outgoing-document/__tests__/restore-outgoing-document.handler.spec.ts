import {
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { OutgoingDocumentReadRepository } from "../../../repository/outgoing-documents.read.repository";
import { OutgoingDocumentWriteRepository } from "../../../repository/outgoing-documents.write.repository";
import { RestoreOutgoingDocumentCommand } from "../restore-outgoing-document.command";
import { RestoreOutgoingDocumentHandler } from "../restore-outgoing-document.handler";

describe("RestoreOutgoingDocumentHandler", () => {
  let handler: RestoreOutgoingDocumentHandler;
  let dataSource: { transaction: jest.Mock };
  let outgoingReadRepository: { findForUpdate: jest.Mock };
  let outgoingWriteRepository: { restore: jest.Mock };

  const mockManager = {
    getRepository: jest.fn().mockReturnValue({
      findOne: jest.fn(),
    }),
  } as any;

  beforeEach(async () => {
    dataSource = {
      transaction: jest.fn().mockImplementation(async (cb: (manager: any) => Promise<unknown>) =>
        cb(mockManager),
      ),
    };

    outgoingReadRepository = { findForUpdate: jest.fn() };
    outgoingWriteRepository = { restore: jest.fn().mockResolvedValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestoreOutgoingDocumentHandler,
        { provide: DataSource, useValue: dataSource },
        { provide: OutgoingDocumentReadRepository, useValue: outgoingReadRepository },
        { provide: OutgoingDocumentWriteRepository, useValue: outgoingWriteRepository },
      ],
    }).compile();

    handler = module.get<RestoreOutgoingDocumentHandler>(RestoreOutgoingDocumentHandler);
  });

  const createCommand = (overrides: Partial<{ id: string }> = {}) =>
    new RestoreOutgoingDocumentCommand(overrides.id ?? "doc-123");

  describe("execute", () => {
    it("should restore an archived outgoing document", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({ id: "doc-123" });

      const command = createCommand();
      await handler.execute(command);

      expect(outgoingReadRepository.findForUpdate).toHaveBeenCalledWith(mockManager, "doc-123");
      expect(outgoingWriteRepository.restore).toHaveBeenCalledWith(mockManager, "doc-123");
    });

    it("should throw NotFoundException when outgoing document does not exist at all", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue(null);
      mockManager.getRepository.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow("Outgoing document not found.");
    });

    it("should throw ConflictException when document exists but is not archived", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue(null);
      mockManager.getRepository.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id: "doc-123" }),
      });

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Outgoing document is not archived.",
      );
    });

    it("should throw ConflictException when restore fails", async () => {
      outgoingReadRepository.findForUpdate.mockResolvedValue({ id: "doc-123" });
      outgoingWriteRepository.restore.mockResolvedValue(false);

      const command = createCommand();
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      await expect(handler.execute(command)).rejects.toThrow(
        "Failed to restore outgoing document.",
      );
    });
  });
});
