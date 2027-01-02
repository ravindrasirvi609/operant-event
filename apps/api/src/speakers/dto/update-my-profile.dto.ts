import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { BlankToNull } from '../../common/transforms/blank-to-null';

/** What speakers may change about themselves. Their sessions are the organizer's. */
export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @BlankToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  designation?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  institution?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  bio?: string | null;
}
