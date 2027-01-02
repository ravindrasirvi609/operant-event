import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { BlankToNull } from '../../common/transforms/blank-to-null';

export class CreateSpeakerDto {
  @IsOptional()
  @IsString()
  userId?: string;

  /** Gives the speaker their own page, once an account has confirmed it. */
  @BlankToNull()
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsString()
  institution?: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  photoFileId?: string;

  @IsOptional()
  @IsString()
  country?: string;
}
