import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateConferenceSettingsDto {
  @IsOptional()
  @IsBoolean()
  abstractEnabled?: boolean;

  @IsOptional()
  @IsDateString()
  abstractStartDate?: string | null;

  @IsOptional()
  @IsDateString()
  abstractEndDate?: string | null;

  @IsOptional()
  @IsBoolean()
  reviewEnabled?: boolean;

  @IsOptional()
  @IsIn(['SINGLE_BLIND', 'DOUBLE_BLIND', 'OPEN'])
  reviewMode?: 'SINGLE_BLIND' | 'DOUBLE_BLIND' | 'OPEN';

  @IsOptional()
  @IsBoolean()
  registrationEnabled?: boolean;

  @IsOptional()
  @IsDateString()
  registrationStartDate?: string | null;

  @IsOptional()
  @IsDateString()
  registrationEndDate?: string | null;

  @IsOptional()
  @IsBoolean()
  paymentEnabled?: boolean;

  @IsOptional()
  @IsString()
  manualPaymentInstructions?: string;

  @IsOptional()
  @IsBoolean()
  certificateEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  checkinEnabled?: boolean;

  @IsOptional()
  @IsObject()
  certificateTemplateFieldPositions?: Record<string, { x: number; y: number }>;
}
