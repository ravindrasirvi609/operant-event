import { IsNotEmpty, IsString } from 'class-validator';

export class SaveEmailTemplateDto {
  @IsString()
  @IsNotEmpty()
  subject!: string;

  @IsString()
  @IsNotEmpty()
  body!: string;
}
