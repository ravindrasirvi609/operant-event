import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;

  /** Keeps an account that is waiting to be deleted. Without it, such a login is refused. */
  @IsOptional()
  @IsBoolean()
  keepAccount?: boolean;
}
