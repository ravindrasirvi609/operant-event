import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MinLength,
} from 'class-validator';
import { BlankToNull } from '../../common/transforms/blank-to-null';

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @BlankToNull()
  @IsOptional()
  @IsEmail()
  contactEmail?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsString()
  contactPhone?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsUrl()
  website?: string | null;

  /** An image uploaded to this organization; `null` removes the logo. */
  @IsOptional()
  @IsString()
  logoFileId?: string | null;

  @BlankToNull()
  @IsOptional()
  @Matches(/^#[0-9a-f]{6}$/i, {
    message: 'brandColor must look like #1a2b3c',
  })
  brandColor?: string | null;
}
