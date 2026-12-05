import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { DocumentFileEntity } from "./document-file.entity";

@Entity("document_tracking_tokens")
export class DocumentTrackingTokenEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "document_file_id", type: "uuid", unique: true })
  documentFileId!: string;

  @OneToOne(() => DocumentFileEntity, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "document_file_id" })
  documentFile!: DocumentFileEntity;

  @Column({ name: "token_hash", type: "varchar", length: 64, unique: true })
  tokenHash!: string;
}
