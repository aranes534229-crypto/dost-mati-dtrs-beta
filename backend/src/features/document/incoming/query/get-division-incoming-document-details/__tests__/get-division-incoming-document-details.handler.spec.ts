import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { RoutedIncomingDocumentDetailsDto } from "../../dto/get-division-incoming-document-details-dto";
import { IncomingDocumentsReadRepository } from "../../../repository/incoming-document-repository/active/incoming-document.read.repository";
import { GetDivisionIncomingDocumentDetailsHandler } from "../get-division-incoming-document-details.handler";
import { GetDivisionIncomingDocumentDetailsQuery } from "../get-division-incoming-document-details.query";

describe("GetDivisionIncomingDocumentDetailsHandler", () => {
  let handler: GetDivisionIncomingDocumentDetailsHandler;
  let incomingReadRepository: { findDetailsByDivision: jest.Mock };

  beforeEach(async () => {
    incomingReadRepository = {
      findDetailsByDivision: jest.fn().mockResolvedValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetDivisionIncomingDocumentDetailsHandler,
        { provide: IncomingDocumentsReadRepository, useValue: incomingReadRepository },
      ],
    }).compile();

    handler = module.get<GetDivisionIncomingDocumentDetailsHandler>(GetDivisionIncomingDocumentDetailsHandler);
  });

  const createQuery = (overrides: Partial<{
    incomingDocumentId?: string;
    divisionId?: string | undefined;
  }> = {}) => {
    const divisionId = Object.prototype.hasOwnProperty.call(overrides, 'divisionId')
      ? overrides.divisionId
      : "division-123";

    return new GetDivisionIncomingDocumentDetailsQuery(
      overrides.incomingDocumentId ?? "doc-123",
      divisionId,
    );
  };

  const createMockDetails = (overrides: Partial<{
    id: string;
    code: string;
    subject: string;
    summary: string;
    sender: string;
    recipient: string;
    dateReceived: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    routingAssignmentCounts: { total: string; ongoing: string; complete: string };
  }> = {}) => ({
    id: overrides.id ?? "doc-123",
    code: overrides.code ?? "INC-2024-0001",
    subject: overrides.subject ?? "Test Subject",
    summary: overrides.summary ?? "Test summary",
    sender: overrides.sender ?? "Test Sender",
    recipient: overrides.recipient ?? "Test Recipient",
    dateReceived: overrides.dateReceived ?? "2024-01-15",
    status: overrides.status ?? "PENDING",
    createdAt: overrides.createdAt ?? new Date("2024-01-15"),
    updatedAt: overrides.updatedAt ?? new Date("2024-01-15"),
    routingAssignmentCounts: overrides.routingAssignmentCounts ?? { total: "5", ongoing: "2", complete: "3" },
  });

  describe("execute", () => {
    it("should throw ForbiddenException when divisionId is not provided", async () => {
      const query = createQuery({ divisionId: undefined });
      await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
      await expect(handler.execute(query)).rejects.toThrow("Division access is not associated with this user.");
    });

    it("should return document details when found", async () => {
      const mockDetails = createMockDetails();
      incomingReadRepository.findDetailsByDivision.mockResolvedValue(mockDetails);

      const query = createQuery();
      const result = await handler.execute(query);

      expect(incomingReadRepository.findDetailsByDivision).toHaveBeenCalledWith("doc-123", "division-123");
      expect(result).toEqual(mockDetails);
    });

    it("should throw NotFoundException when document not found", async () => {
      incomingReadRepository.findDetailsByDivision.mockResolvedValue(null);

      const query = createQuery();
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(query)).rejects.toThrow("Incoming document not found.");
    });
  });
});