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
import { IsValidCursor } from "../../../../common/validators/is-valid-curoser.decorator";
import { ArchivedIncomingDocumentSortOrder } from "../enums/archived-incoming-document-sort-order.enum";

export class FindArchivedIncomingDocumentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsEnum(ArchivedIncomingDocumentSortOrder)
  sort: ArchivedIncomingDocumentSortOrder =
    ArchivedIncomingDocumentSortOrder.NEWEST_ARCHIVED;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsValidCursor()
  cursor?: string;
}
