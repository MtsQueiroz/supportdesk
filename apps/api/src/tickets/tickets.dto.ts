import { TicketCategory, TicketPriority, TicketStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';
import { PageQuery, Trim } from '../common/request.dto';

const ticketSorts = ['updated', 'newest', 'oldest', 'priority'] as const;
export type TicketSort = (typeof ticketSorts)[number];

export class TicketQuery extends PageQuery {
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;

  @IsOptional()
  @IsEnum(TicketCategory)
  category?: TicketCategory;

  @IsOptional()
  @IsIn(['mine', 'unassigned'])
  assignment?: 'mine' | 'unassigned';

  @IsIn(ticketSorts)
  sort: TicketSort = 'updated';
}

export class CreateTicketDto {
  @Trim()
  @IsString()
  @Length(5, 140)
  title!: string;

  @Trim()
  @IsString()
  @Length(10, 8000)
  description!: string;

  @IsEnum(TicketCategory)
  category!: TicketCategory;

  @IsEnum(TicketPriority)
  priority!: TicketPriority;
}

export class ChangeStatusDto {
  @IsEnum(TicketStatus)
  status!: TicketStatus;
}

export class AssignTicketDto {
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  assigneeId!: string | null;
}

export class CommentDto {
  @Trim()
  @IsString()
  @Length(1, 4000)
  body!: string;
}

export class ActivityQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before?: number;
}
