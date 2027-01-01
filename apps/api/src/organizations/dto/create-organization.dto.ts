import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
} from 'class-validator';
import { BlankToNull } from '../../common/transforms/blank-to-null';

export class CreateOrganizationDto {
  // ── Organization details ────────────────────────────────────────────────────

  @IsString()
  @MinLength(1)
  name!: string;

  @BlankToNull()
  @IsOptional()
  @IsString()
  @MinLength(1)
  slug?: string | null;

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

  // ── Owner provisioning (required by SuperAdmin — they create an org on
  //    behalf of a customer and designate, or provision, its first owner) ──────

  /** Email address of the person who will become Organization Owner.
   *  If no account exists yet, one is created with INVITED status and a
   *  set-password email is dispatched automatically. */
  @IsEmail()
  ownerEmail!: string;

  @IsString()
  @MinLength(1)
  ownerFirstName!: string;

  @IsString()
  @MinLength(1)
  ownerLastName!: string;
}
