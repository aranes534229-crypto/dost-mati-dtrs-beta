import { NotFoundException } from "@nestjs/common";
import { Readable } from "node:stream";
import { Test, type TestingModule } from "@nestjs/testing";
import { FileStreamResponse } from "../../../../../common/file-stream/document-file-stream.type";
import { S3Service } from "../../../../../../storage/s3/s3.service";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { GetIncomingDocumentFileStreamHandler } from "../get-incoming-document-file-stream.handler";
import { GetIncomingDocumentFileStreamQuery } from "../get-incoming-document-file-stream.query";

describe("GetIncomingDocumentFileStreamHandler", () => {
  let handler: GetIncomingDocumentFileStreamHandler;
  let incomingReadRepository: { findByIdWithFile: jest.Mock };
  let s3Service: { get: jest.Mock };

  beforeEach(async () => {
    incomingReadRepository = { findByIdWithFile: jest.fn().mockResolvedValue(null) };
    s3Service = { get: jest.fn().mockResolvedValue({ Body: new Readable() }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetIncomingDocumentFileStreamHandler,
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
        { provide: S3Service, useValue: s3Service },
      ],
    }).compile();

    handler = module.get<GetIncomingDocumentFileStreamHandler>(GetIncomingDocumentFileStreamHandler);
  });

  const createQuery = (overrides: Partial<{
    id: string;
  }> = {}) => {
    return new GetIncomingDocumentFileStreamQuery(
      overrides.id ?? "doc-123",
    );
  };

  describe("execute", () => {
    it("should return file stream when document and file exist", async () => {
      const mockStream = new Readable();
      incomingReadRepository.findByIdWithFile.mockResolvedValue({
        id: "doc-123",
        document_file: {
          id: "file-123",
          file_name: "test.pdf",
          object_key: "incoming/2024/01/test.pdf",
        },
      });
      s3Service.get.mockResolvedValue({ Body: mockStream });

      const query = createQuery();
      const result = await handler.execute(query);

      expect(incomingReadRepository.findByIdWithFile).toHaveBeenCalledWith("doc-123");
      expect(s3Service.get).toHaveBeenCalledWith("incoming/2024/01/test.pdf");
      expect(result).toEqual({
        stream: mockStream,
        filename: "test.pdf",
      });
    });

    it("should throw NotFoundException when document not found", async () => {
      incomingReadRepository.findByIdWithFile.mockResolvedValue(null);

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Cannot find data");
    });

    it("should throw NotFoundException when document_file not found", async () => {
      incomingReadRepository.findByIdWithFile.mockResolvedValue({
        id: "doc-123",
        document_file: null,
      });

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Cannot find file");
    });

    it("should throw Error when S3 body is not a Readable stream", async () => {
      incomingReadRepository.findByIdWithFile.mockResolvedValue({
        id: "doc-123",
        document_file: {
          id: "file-123",
          file_name: "test.pdf",
          object_key: "incoming/2024/01/test.pdf",
        },
      });
      s3Service.get.mockResolvedValue({ Body: "not a stream" });

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow("The stored document could not be read as a stream.");
    });
  });
});