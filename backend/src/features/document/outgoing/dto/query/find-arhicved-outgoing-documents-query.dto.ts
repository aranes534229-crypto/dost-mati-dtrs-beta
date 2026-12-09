import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { IsValidCursor } from "../../../../../common/validators/is-valid-curoser.decorator";
import { ArchivedOutgoingDocumentSortOrder } from "../../enums/archived-outgoing-document-sort-order.enum";

export class FindArchivedOutgoingDocumentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsValidCursor()
  cursor?: string;

  @IsOptional()
  @IsEnum(ArchivedOutgoingDocumentSortOrder)
  sort: ArchivedOutgoingDocumentSortOrder =
    ArchivedOutgoingDocumentSortOrder.NEWEST_ARCHIVED;
}
