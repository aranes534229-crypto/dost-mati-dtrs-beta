import { FindArchivedOutgoingDocumentsQueryDto } from "../../dto/query/find-arhicved-outgoing-documents-query.dto";

export class FindArchivedOutgoingDocumentsQuery {
  constructor(public readonly filters: FindArchivedOutgoingDocumentsQueryDto) {}
}
