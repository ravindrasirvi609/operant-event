import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * One role for a member: everywhere in the organization, or limited to one
 * conference, or to one track of it. Repeat the role for several conferences.
 */
export class RoleGrantDto {
  @IsString()
  @IsNotEmpty()
  roleId!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  conferenceId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  trackId?: string;
}
