import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import type { OrganizationPlan } from '@operant-event/database';

/** The whole plan at once: whatever is left out or null has no end, or the plan's own limit. */
export class UpdatePlanDto {
  @IsIn(['FREE', 'STARTER', 'PRO'])
  plan!: OrganizationPlan;

  /** The last day, e.g. 2027-12-31. */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {
    message: 'The last day must be a date.',
  })
  planExpiresAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxActiveEvents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxRegistrationsPerEvent?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxMembers?: number | null;
}
