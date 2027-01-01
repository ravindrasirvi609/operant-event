import { Transform } from 'class-transformer';

/**
 * Forms send '' for an optional field that was left empty. Turn that into null
 * so @IsOptional skips the format checks and a saved value is cleared.
 */
export const BlankToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
