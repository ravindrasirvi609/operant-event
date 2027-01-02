import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUrl,
  MinLength,
} from 'class-validator';
import { BlankToNull } from '../../common/transforms/blank-to-null';

export class CreateConferenceDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @BlankToNull()
  @IsOptional()
  @IsString()
  shortName?: string | null;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsTimeZone()
  timezone!: string;

  @IsOptional()
  @IsString()
  venueName?: string;

  @IsOptional()
  @IsString()
  venueAddress?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @BlankToNull()
  @IsOptional()
  @IsUrl()
  website?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsEmail()
  contactEmail?: string | null;
}
