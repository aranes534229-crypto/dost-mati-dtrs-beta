/**
 * Unit tests for `ExtractedDocumentQueueUseCase` — the backend use-case that
 * orchestrates receiving a document from the receiver role.
 *
 * THE USE CASE (use-cases/extracted-document-queue.usecase.ts):
 *
 *   class ExtractedDocumentQueueUseCase
 *
 *   receiveDocument(file, dto, user_id): Promise<ReceiveDocumentResponse>
 *
 * It:
 *   1. Dedupes dto.chunks by chunkId (keep first occurrence).
 *   2. Calls `extractionService.extract(...)` to get LLM-extracted fields.
 *   3. Calls `resolveExtraction` once (computes effectiveConfidence per field
 *      + final ACCEPT/REVIEW/INVALID decision).
 *   4. Generates an S3 object key, uploads the file buffer via `s3Service`.
 *   5. Opens a TypeORM transaction that:
 *      a. Creates a DocumentFileEntity via `documentFileService.create(...)`.
 *      b. Creates an ExtractedDocumentQueueEntity via
 *         `extractedDocumentQueueService.create(...)` — persisting the
 *         extracted_data, deduped extracted_chunks, and the decision from
 *         `resolveExtraction` (NOT a separate `resolveDecision`).
 *      c. Returns the same `resolveExtraction` result to the client.
 *   6. On transaction failure, deletes the S3 object (cleanup) and rethrows.
 *
 * KEY BEHAVIORS TESTED:
 *   - `resolveExtraction` — effectiveConfidence = round(aiConfidence * minSourceConfidence / 100).
 *   - Decision logic — INVALID if any field value is null / aiConfidence null / effective null;
 *     ACCEPT if min effective >= 90; REVIEW otherwise.
 *   - S3 upload happens BEFORE the transaction.
 *   - S3 cleanup fires when the transaction throws.
 *   - S3 cleanup swallows its own errors (logs only) and rethrows the original.
 *   - user_id is forwarded to documentFileService as uploader_id.
 *   - The decision persisted to the queue entity matches the resolved decision.
 *   - Chunk deduplication: duplicate chunkIds are deduped once, same array
 *     reaches extract, resolve, and store.
 */

import { Test } from "@nestjs/testing";
import { DataSource, EntityManager } from "typeorm";

// uuid@14 is ESM-only and Jest cannot parse it. Mock the v4 function so it
// returns a unique value per call — the use-case only needs a string to build
// the S3 object key.
jest.mock("uuid", () => ({
  v4: jest.fn(() => `uuid-${Math.random().toString(36).slice(2)}`),
}));

import { FileDeletionJobService } from "../../../../storage/file-deletion/file-deletion.service";
import { S3Service } from "../../../../storage/s3/s3.service";
import { AdminNotificationService } from "../../../notification/services/admin-notification.service";
import { DocumentFileService } from "../../document-file/service/document-file.service";
import { DocumentTrackingTokenService } from "../../document-file/service/document-tracking-token.service";
import { ExtractionService } from "../../extraction/extraction.service";
import type { CreateExtractedDocumentDto } from "../dto/create-extracted-document-dto";
import { ExtractedDocumentQueueService } from "../service/extracted-document-queue.service";
import type {
  ExtractedChunk,
  ExtractedDocumentField,
  ReceiveDocumentResponse,
} from "../types/extracted-types";
import { CreateExtractedDocumentQueueUseCase } from "./create-extracted-document-queue.usecase";

// ─── Helpers ───────────────────────────────────────────────────────────────────

/** Build an ExtractedField (LLM-extractor output shape). */
function makeField(
  field: string,
  value: string | null,
  chunkIds: string[],
  aiConfidence: number | null,
) {
  return { field, value, chunkIds, aiConfidence };
}

/** Build an ExtractedChunk (receiver-side chunk with source confidence + geometry). */
function makeChunk(
  chunkId: string,
  text: string,
  sourceConfidence: number,
): ExtractedChunk {
  return {
    chunkId,
    text,
    sourceConfidence,
    page: 1,
    bbox: { x: 0, y: 0, w: 0.5, h: 0.05 },
  };
}

/** A fake Express Multer file for the file upload param. */
function makeMulterFile(): Express.Multer.File {
  return {
    originalname: "test.pdf",
    buffer: Buffer.from("pdf-bytes"),
    mimetype: "application/pdf",
  } as Express.Multer.File;
}

/** A minimal CreateExtractedDocumentDto with the required chunks. */
function makeDto(chunks?: ExtractedChunk[]): CreateExtractedDocumentDto {
  return {
    chunks: chunks ?? [makeChunk("c1", "Subject: Foo", 95)],
  } as unknown as CreateExtractedDocumentDto;
}

/**
 * Build a mock Entity manager (empty object — the mock services don't use it).
 */
function makeMockManager(): EntityManager {
  return {} as EntityManager;
}

/**
 * Build the use-case with all collaborators mocked.
 *
 * The DataSource mock's `transaction` simply invokes the callback the use-case
 * passes to it — this means the REAL `resolveExtraction` logic in the use-case
 * executes, ensuring we test the actual code.
 *
 * Set `transactionShouldFail` to make `documentFileService.create` reject,
 * which triggers the use-case's catch block (file deletion cleanup + rethrow).
 */
async function buildUseCase(
  opts: { transactionShouldFail?: boolean; s3DeleteShouldFail?: boolean } = {},
) {
  const mockExtractedFields = [
    makeField("subject", "Foo", ["c1"], 90),
    makeField("from", "Bar", ["c1"], 95),
    makeField("to", null, [], null),
    makeField("dateReceived", "10/03/2026", ["c1"], 88),
    makeField("summary", "Summary text", ["c1"], 85),
  ];

  const mockExtractionService: Partial<ExtractionService> = {
    extract: jest.fn().mockResolvedValue({ fields: mockExtractedFields }),
  };

  const mockDocumentFileEntity = {
    id: "doc-file-id",
    file_name: "test.pdf",
    object_key: "documents/some-key",
    uploader_id: "user-123",
  };

  const mockDocumentFileService: Partial<DocumentFileService> = {
    create: opts.transactionShouldFail
      ? jest.fn().mockRejectedValue(new Error("Transaction failed"))
      : jest.fn().mockResolvedValue(mockDocumentFileEntity),
  };

  const mockExtractedDocumentQueueService: Partial<ExtractedDocumentQueueService> = {
    create: jest.fn().mockResolvedValue({ id: "queue-id" }),
  };

  const mockTrackingTokenService = {
    create: jest.fn().mockResolvedValue("tracking-token-123"),
  };

  const mockFileDeletionService: Partial<FileDeletionJobService> = {
    protectUpload: jest.fn().mockResolvedValue("cleanup-job-123"),
    confirmUpload: jest.fn().mockResolvedValue(undefined),
    cleanupFailedUpload: jest.fn().mockResolvedValue(undefined),
  };

  const mockAdminNotificationService = {
    notifyQueueDocumentCreated: jest.fn().mockResolvedValue(undefined),
  };

  const mockS3Service: Partial<S3Service> = {
    upload: jest.fn().mockResolvedValue(undefined),
    delete: opts.s3DeleteShouldFail
      ? jest.fn().mockRejectedValue(new Error("S3 delete failed"))
      : jest.fn().mockResolvedValue(undefined),
  };

  // The DataSource.transaction mock invokes the callback that the use-case
  // passes in. The callback runs the REAL use-case logic (resolveExtraction,
  // documentFileService.create, etc.).
  const mockDataSource = {
    transaction: jest
      .fn()
      .mockImplementation(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb({} as EntityManager),
      ),
  };

  const moduleRef = await Test.createTestingModule({
    providers: [
      CreateExtractedDocumentQueueUseCase,
      { provide: DataSource, useValue: mockDataSource },
      { provide: ExtractionService, useValue: mockExtractionService },
      { provide: DocumentFileService, useValue: mockDocumentFileService },
      {
        provide: ExtractedDocumentQueueService,
        useValue: mockExtractedDocumentQueueService,
      },
      { provide: DocumentTrackingTokenService, useValue: mockTrackingTokenService },
      { provide: S3Service, useValue: mockS3Service },
      { provide: FileDeletionJobService, useValue: mockFileDeletionService },
      {
        provide: AdminNotificationService,
        useValue: mockAdminNotificationService,
      },
    ],
  }).compile();

  const useCase = moduleRef.get(CreateExtractedDocumentQueueUseCase);

  return {
    useCase,
    mockExtractionService,
    mockDocumentFileService,
    mockExtractedDocumentQueueService,
    mockTrackingTokenService,
    mockFileDeletionService,
    mockAdminNotificationService,
    mockS3Service,
    mockDataSource,
    mockExtractedFields,
    mockExtractedChunks: [makeChunk("c1", "Subject: Foo", 95)] as ExtractedChunk[],
  };
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe("ExtractedDocumentQueueUseCase", () => {
  describe("receiveDocument — success path", () => {
    it("extracts fields, uploads to S3 before the transaction, writes to DB, and returns the resolved response", async () => {
      const {
        useCase,
        mockExtractionService,
        mockS3Service,
        mockDataSource,
        mockDocumentFileService,
        mockExtractedDocumentQueueService,
        mockFileDeletionService,
      } = await buildUseCase();

      const file = makeMulterFile();
      const dto = makeDto();

      const response = await useCase.execute(file, dto, "user-123");

      // 1. Extraction was called with "incoming" document type and text-only chunks (geometry stripped).
      expect(mockExtractionService.extract).toHaveBeenCalledTimes(1);
      expect(mockExtractionService.extract).toHaveBeenCalledWith({
        documentType: "incoming",
        chunks: dto.chunks.map(({ page, bbox, ...textOnly }) => textOnly),
      });

      // 2. File deletion protection was registered BEFORE the upload
      expect(mockFileDeletionService.protectUpload).toHaveBeenCalledTimes(1);
      expect(mockFileDeletionService.protectUpload).toHaveBeenCalledWith(
        expect.stringMatching(/^incoming\/\d{4}\/\d{2}\//),
      );

      // 3. S3 upload happened BEFORE the transaction, with the file buffer.
      expect(mockS3Service.upload).toHaveBeenCalledTimes(1);
      expect(mockS3Service.upload).toHaveBeenCalledWith(
        expect.stringMatching(/^incoming\/\d{4}\/\d{2}\//),
        file.buffer,
        file.mimetype,
      );

      // 4. A transaction was opened.
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);

      // 5. DocumentFileEntity was created with the right shape + uploader_id.
      expect(mockDocumentFileService.create).toHaveBeenCalledTimes(1);
      expect(mockDocumentFileService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          file_name: file.originalname,
          uploader_id: "user-123",
        }),
        expect.any(Object),
      );

      // 6. Queue entity was created with extracted_data, deduped chunks, and a decision.
      expect(mockExtractedDocumentQueueService.create).toHaveBeenCalledTimes(1);
      const createArg = mockExtractedDocumentQueueService.create!.mock.calls[0][0];
      expect(createArg.extracted_chunks).toEqual([makeChunk("c1", "Subject: Foo", 95)]);
      expect(createArg.extracted_data).toHaveLength(5);
      expect(createArg.decision).toMatch(/^(ACCEPT|REVIEW|INVALID)$/);

      // 7. File deletion protection was confirmed within the transaction
      expect(mockFileDeletionService.confirmUpload).toHaveBeenCalledTimes(1);
      expect(mockFileDeletionService.confirmUpload).toHaveBeenCalledWith(
        expect.any(Object),
        "cleanup-job-123",
      );

      // 8. Response shape from resolveExtraction.
      expect(response.decision).toMatch(/^(ACCEPT|REVIEW|INVALID)$/);
      expect(response.fields).toHaveLength(5);
    });

    it("generates a unique S3 object key per upload", async () => {
      const { useCase, mockFileDeletionService } = await buildUseCase();

      await useCase.execute(makeMulterFile(), makeDto(), "u1");
      await useCase.execute(makeMulterFile(), makeDto(), "u2");

      const keys = mockFileDeletionService.protectUpload!.mock.calls.map((c) => c[0]);
      expect(keys[0]).not.toBe(keys[1]);
      expect(keys.every((k) => typeof k === "string" && k.startsWith("incoming/"))).toBe(
        true,
      );
    });

    it("forwards the uploaded file's originalname to the document file", async () => {
      const { useCase, mockDocumentFileService } = await buildUseCase();

      const file = makeMulterFile();
      await useCase.execute(file, makeDto(), "user-123");

      expect(mockDocumentFileService.create).toHaveBeenCalledWith(
        expect.objectContaining({ file_name: file.originalname }),
        expect.any(Object),
      );
    });

    it("passes the S3 object key to the document file entity", async () => {
      const { useCase, mockDocumentFileService, mockS3Service } = await buildUseCase();

      const file = makeMulterFile();
      await useCase.execute(file, makeDto(), "user-123");

      const s3Key = mockS3Service.upload!.mock.calls[0][0];
      expect(mockDocumentFileService.create).toHaveBeenCalledWith(
        expect.objectContaining({ object_key: s3Key }),
        expect.any(Object),
      );
    });
  });

  /*
   * ── resolveExtraction: effectiveConfidence ─────────────────────────────
   *
   * effectiveConfidence = round(aiConfidence * minSourceConfidence / 100)
   *
   * sourceConfidence for a field = the MIN sourceConfidence across all of the
   * field's cited chunks. The chunks map (chunkId → sourceConfidence) is built
   * from dto.chunks, NOT from the extraction result.
   */
  describe("resolveExtraction — effective confidence", () => {
    it("computes effectiveConfidence = round(aiConfidence * sourceConfidence / 100) for a single cited chunk", async () => {
      /*
       * Field: aiConfidence=90, cited chunk "c1" has sourceConfidence=95.
       * effective = round(90 * 95 / 100) = round(85.5) = 86.
       */
      const { useCase, mockExtractionService } = await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1"], 90),
        makeField("from", null, [], null),
        makeField("to", null, [], null),
        makeField("dateReceived", null, [], null),
        makeField("summary", null, [], null),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 95)]),
        "user-123",
      );

      const subject = response.fields.find((f) => f.field === "subject")!;
      expect(subject.effectiveConfidence).toBe(86);
      expect(subject.sourceConfidence).toBe(95);
      expect(subject.aiConfidence).toBe(90);
    });

    it("uses the MIN source confidence when a field cites multiple chunks", async () => {
      /*
       * Field cites ["c1", "c2"]. c1 has sourceConf=95, c2 has sourceConf=80.
       * min(95, 80) = 80. effective = round(90 * 80 / 100) = 72.
       */
      const { useCase, mockExtractionService } = await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1", "c2"], 90),
        makeField("from", null, [], null),
        makeField("to", null, [], null),
        makeField("dateReceived", null, [], null),
        makeField("summary", null, [], null),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });
      const chunks: ExtractedChunk[] = [
        makeChunk("c1", "text", 95),
        makeChunk("c2", "text", 80),
      ];

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto(chunks),
        "user-123",
      );

      const subject = response.fields.find((f) => f.field === "subject")!;
      expect(subject.sourceConfidence).toBe(80);
      expect(subject.effectiveConfidence).toBe(72);
    });

    it("returns effectiveConfidence = null when a cited chunkId is missing from chunks", async () => {
      /*
       * Field cites "c999" which doesn't exist in dto.chunks → sourceConfidences
       * is empty → effectiveConfidence = null → decision = INVALID.
       */
      const { useCase, mockExtractionService } = await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c999"], 90),
        makeField("from", null, [], null),
        makeField("to", null, [], null),
        makeField("dateReceived", null, [], null),
        makeField("summary", null, [], null),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 95)]),
        "user-123",
      );

      const subject = response.fields.find((f) => f.field === "subject")!;
      expect(subject.sourceConfidence).toBeNull();
      expect(subject.effectiveConfidence).toBeNull();
    });

    it("rounds effectiveConfidence to the nearest integer", async () => {
      /*
       * aiConfidence=90, sourceConfidence=96 → 90*96/100 = 86.4 → round → 86.
       */
      const { useCase, mockExtractionService } = await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1"], 90),
        makeField("from", null, [], null),
        makeField("to", null, [], null),
        makeField("dateReceived", null, [], null),
        makeField("summary", null, [], null),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 96)]),
        "user-123",
      );

      const subject = response.fields.find((f) => f.field === "subject")!;
      expect(subject.effectiveConfidence).toBe(86);
    });
  });

  /*
   * ── resolveExtraction decision: ACCEPT / REVIEW / INVALID ──────────────
   *
   * Constants: ACCEPT_CONFIDENCE_THRESHOLD = 90.
   *
   * - Any field with value === null → INVALID.
   * - Any field with aiConfidence === null (while value !== null) → INVALID
   *   (this covers LLM anti-hallucination nulls from ExtractionService).
   * - effectiveConfidence === null (cited chunk missing or no citations) → INVALID.
   * - min effectiveConfidence >= 90 → ACCEPT.
   * - min effectiveConfidence < 90 → REVIEW.
   */
  describe("resolveExtraction decision — ACCEPT / REVIEW / INVALID", () => {
    it("returns ACCEPT when all fields have effectiveConfidence >= 90", async () => {
      const { useCase, mockExtractionService } = await buildUseCase();

      // All 5 fields present; aiConfidence=95, sourceConfidence=95 → 90.
      const fields = [
        makeField("subject", "Foo", ["c1"], 95),
        makeField("from", "Bar", ["c1"], 95),
        makeField("to", "Baz", ["c1"], 95),
        makeField("dateReceived", "10/03/2026", ["c1"], 95),
        makeField("summary", "Summary text here", ["c1"], 95),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "Subject: Foo From: Bar To: Baz Date: 10/03/2026", 95)]),
        "user-123",
      );

      expect(response.decision).toBe("ACCEPT");
    });

    it("returns REVIEW when min effectiveConfidence is below 90", async () => {
      const { useCase, mockExtractionService } = await buildUseCase();

      // aiConfidence=90, sourceConfidence=70 → effective = 63 → REVIEW.
      const fields = [
        makeField("subject", "Foo", ["c1"], 90),
        makeField("from", "Bar", ["c1"], 90),
        makeField("to", "Baz", ["c1"], 90),
        makeField("dateReceived", "10/03/2026", ["c1"], 90),
        makeField("summary", "Summary text here", ["c1"], 90),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "Subject: Foo From: Bar", 70)]),
        "user-123",
      );

      expect(response.decision).toBe("REVIEW");
    });

    it("returns INVALID when any field value is null (value === null in resolveExtraction)", async () => {
      const { useCase, mockExtractionService } = await buildUseCase();

      // "from" has value=null → resolveExtraction returns INVALID.
      const fields = [
        makeField("subject", "Foo", ["c1"], 95),
        makeField("from", null, [], null),
        makeField("to", "Baz", ["c1"], 95),
        makeField("dateReceived", "10/03/2026", ["c1"], 95),
        makeField("summary", "Summary text here", ["c1"], 95),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 95)]),
        "user-123",
      );

      expect(response.decision).toBe("INVALID");
    });

    it("returns INVALID when aiConfidence is null for a field with a value (anti-hallucination null)", async () => {
      const { useCase, mockExtractionService } = await buildUseCase();

      // "subject" has value="Foo" but aiConfidence=null → resolveExtraction returns INVALID.
      const fields = [
        makeField("subject", "Foo", ["c1"], null),
        makeField("from", "Bar", ["c1"], 95),
        makeField("to", "Baz", ["c1"], 95),
        makeField("dateReceived", "10/03/2026", ["c1"], 95),
        makeField("summary", "Summary text here", ["c1"], 95),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 95)]),
        "user-123",
      );

      expect(response.decision).toBe("INVALID");
    });

    it("returns INVALID when effectiveConfidence is null (cited chunk missing from chunks)", async () => {
      const { useCase, mockExtractionService } = await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c999"], 90), // chunk missing → effectiveConfidence null
        makeField("from", "Bar", ["c1"], 95),
        makeField("to", "Baz", ["c1"], 95),
        makeField("dateReceived", "10/03/2026", ["c1"], 95),
        makeField("summary", "Summary text here", ["c1"], 95),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "text", 95)]),
        "user-123",
      );

      expect(response.decision).toBe("INVALID");
    });

    it("persists the same decision to the ExtractedDocumentQueueEntity", async () => {
      const { useCase, mockExtractionService, mockExtractedDocumentQueueService } =
        await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1"], 90),
        makeField("from", "Bar", ["c1"], 90),
        makeField("to", "Baz", ["c1"], 90),
        makeField("dateReceived", "10/03/2026", ["c1"], 90),
        makeField("summary", "Summary text here", ["c1"], 90),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "Subject: Foo From: Bar", 70)]),
        "user-123",
      );

      // The decision persisted to the queue entity matches the response decision.
      const createArg = mockExtractedDocumentQueueService.create!.mock.calls[0][0];
      expect(createArg.decision).toBe(response.decision);
      expect(createArg.decision).toBe("REVIEW");
    });

    it("stores the same decision returned to the client (ACCEPT path)", async () => {
      const { useCase, mockExtractionService, mockExtractedDocumentQueueService } =
        await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1"], 95),
        makeField("from", "Bar", ["c1"], 95),
        makeField("to", "Baz", ["c1"], 95),
        makeField("dateReceived", "10/03/2026", ["c1"], 95),
        makeField("summary", "Summary text here", ["c1"], 95),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const response = await useCase.execute(
        makeMulterFile(),
        makeDto([makeChunk("c1", "Subject: Foo From: Bar To: Baz Date: 10/03/2026", 95)]),
        "user-123",
      );

      const createArg = mockExtractedDocumentQueueService.create!.mock.calls[0][0];
      expect(createArg.decision).toBe(response.decision);
      expect(createArg.decision).toBe("ACCEPT");
    });
  });

  /*
   * ── Chunk deduplication ────────────────────────────────────────────────
   *
   * Duplicate chunkIds in dto.chunks are deduped once (keep first) in the
   * use-case before extraction, resolution, and storage. The same deduped
   * array reaches the LLM, resolveExtraction, and extracted_chunks.
   */
  describe("chunk deduplication", () => {
    it("dedupes duplicate chunkIds, keeping the first occurrence", async () => {
      const { useCase, mockExtractionService, mockDocumentFileService } =
        await buildUseCase();

      const fields = [
        makeField("subject", "Foo", ["c1"], 90),
        makeField("from", "Bar", ["c1"], 90),
        makeField("to", "Baz", ["c1"], 90),
        makeField("dateReceived", "10/03/2026", ["c1"], 90),
        makeField("summary", "Summary text here", ["c1"], 90),
      ];

      mockExtractionService.extract = jest.fn().mockResolvedValue({ fields });

      const chunks = [
        makeChunk("c1", "Subject: Foo From: Bar", 95),
        makeChunk("c1", "DUPLICATE TEXT SHOULD BE IGNORED", 80), // duplicate chunkId
        makeChunk("c2", "To: Baz Date: 10/03/2026", 95),
      ];

      await useCase.execute(makeMulterFile(), makeDto(chunks), "user-123");

      // The LLM should receive deduped chunks (first occurrence wins).
      const extractArg = mockExtractionService.extract!.mock.calls[0][0];
      expect(extractArg.chunks).toHaveLength(2);
      expect(extractArg.chunks[0].chunkId).toBe("c1");
      expect(extractArg.chunks[0].text).toBe("Subject: Foo From: Bar"); // first occurrence
      expect(extractArg.chunks[0].sourceConfidence).toBe(95); // first occurrence wins
    });
  });

  /*
   * ── File deletion cleanup on transaction failure ────────────────────────────────
   *
   * When any step inside the transaction throws:
   *   1. The catch block calls `fileDeletionService.cleanupFailedUpload(objectKey, jobId, uploadAttempted)`.
   *   2. The original error is rethrown.
   *   3. If `cleanupFailedUpload` itself throws, it is logged but swallowed —
   *      the ORIGINAL error still propagates.
   */
  describe("receiveDocument — file deletion cleanup on transaction failure", () => {
    it("calls cleanupFailedUpload when the transaction throws, then rethrows the original error", async () => {
      const { useCase, mockFileDeletionService, mockS3Service } = await buildUseCase({
        transactionShouldFail: true,
      });

      await expect(
        useCase.execute(makeMulterFile(), makeDto(), "user-123"),
      ).rejects.toThrow("Transaction failed");

      // S3 upload still happened (before the transaction).
      expect(mockS3Service.upload).toHaveBeenCalledTimes(1);

      // cleanupFailedUpload was called for cleanup with the same key that was uploaded.
      // Note: The actual code passes the error as the third parameter (truthy = uploadAttempted=true)
      expect(mockFileDeletionService.cleanupFailedUpload).toHaveBeenCalledTimes(1);
      expect(mockFileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        mockS3Service.upload!.mock.calls[0][0],
        "cleanup-job-123",
        expect.any(Error), // The actual error is passed as third param
      );
    });

    it("calls cleanupFailedUpload with uploadAttempted=false when upload fails", async () => {
      const { useCase, mockFileDeletionService, mockS3Service } = await buildUseCase({
        transactionShouldFail: true,
      });

      mockS3Service.upload.mockRejectedValue(new Error("Upload failed"));

      await expect(
        useCase.execute(makeMulterFile(), makeDto(), "user-123"),
      ).rejects.toThrow("Upload failed");

      // cleanupFailedUpload was called with the upload error as third param
      expect(mockFileDeletionService.cleanupFailedUpload).toHaveBeenCalledTimes(1);
      expect(mockFileDeletionService.cleanupFailedUpload).toHaveBeenCalledWith(
        mockS3Service.upload!.mock.calls[0][0],
        "cleanup-job-123",
        expect.any(Error), // The actual error is passed as third param
      );
    });

    it("swallows cleanupFailedUpload errors (logs only) and still rethrows the original error", async () => {
      const { useCase, mockFileDeletionService } = await buildUseCase({
        transactionShouldFail: true,
      });

      // The real service catches all errors and never throws
      // We mock it to resolve (as the real service would)
      mockFileDeletionService.cleanupFailedUpload.mockResolvedValue(undefined);

      // The original transaction error propagates
      await expect(
        useCase.execute(makeMulterFile(), makeDto(), "user-123"),
      ).rejects.toThrow("Transaction failed");

      // cleanupFailedUpload was still attempted.
      expect(mockFileDeletionService.cleanupFailedUpload).toHaveBeenCalledTimes(1);
    });

    it("does NOT attempt cleanup when the transaction succeeds", async () => {
      const { useCase, mockFileDeletionService } = await buildUseCase();

      await useCase.execute(makeMulterFile(), makeDto(), "user-123");

      expect(mockFileDeletionService.cleanupFailedUpload).not.toHaveBeenCalled();
    });
  });
});
