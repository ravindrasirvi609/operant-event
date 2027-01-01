import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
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

  @IsOptional()
  @IsString()
  logoFileId?: string;
}
