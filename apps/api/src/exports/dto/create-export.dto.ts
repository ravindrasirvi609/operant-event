import { IsIn } from 'class-validator';

export const EXPORT_TYPES = [
  'ABSTRACTS',
  'REGISTRATIONS',
  'PAYMENTS',
  'AUDIT_LOG',
] as const;

export type ExportType = (typeof EXPORT_TYPES)[number];

export class CreateExportDto {
  @IsIn(EXPORT_TYPES)
  type!: ExportType;
}
