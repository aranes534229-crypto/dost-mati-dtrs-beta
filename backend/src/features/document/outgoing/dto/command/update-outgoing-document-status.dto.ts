import { Transform } from "class-transformer";
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from "class-validator";
import { OutgoingDocumentStatus } from "../../entities/outgoing-document-entity";

export class UpdateOutgoingDocumentStatusDto {
  @IsEnum(OutgoingDocumentStatus)
  status!: OutgoingDocumentStatus;

  @ValidateIf(
    (dto: UpdateOutgoingDocumentStatusDto) =>
      dto.status === OutgoingDocumentStatus.COMPLETED,
  )
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  received_by?: string;

  @ValidateIf(
    (dto: UpdateOutgoingDocumentStatusDto) =>
      dto.status === OutgoingDocumentStatus.COMPLETED,
  )
  @IsDateString({ strict: true })
  date_received?: string;
}
