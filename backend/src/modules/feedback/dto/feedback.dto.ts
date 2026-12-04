import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import {
  ABSOLUTE_MAX_FEEDBACK_DESCRIPTION, FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, FeedbackCategory, FeedbackStatus,
  MIN_FEEDBACK_DESCRIPTION,
} from '../feedback-logic';

export class CreateFeedbackDto {
  /** Facultative (RM-65.2) : le serveur applique AUTRE par défaut. */
  @IsOptional() @IsIn(FEEDBACK_CATEGORIES as unknown as string[]) category?: FeedbackCategory;
  @IsString() @MinLength(MIN_FEEDBACK_DESCRIPTION) @MaxLength(ABSOLUTE_MAX_FEEDBACK_DESCRIPTION) description: string;
}

export class FeedbackQueryDto {
  @IsOptional() @IsIn(FEEDBACK_CATEGORIES as unknown as string[]) category?: FeedbackCategory;
  @IsOptional() @IsIn(FEEDBACK_STATUSES as unknown as string[]) status?: FeedbackStatus;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limit?: number;
}

export class UpdateFeedbackStatusDto {
  @IsIn(FEEDBACK_STATUSES as unknown as string[]) status: FeedbackStatus;
}
