import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SubmitFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsIn(['Excellent', 'Good', 'Average', 'Needs improvement'])
  contentRating!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  comments?: string;
}
