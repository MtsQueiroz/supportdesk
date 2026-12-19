import {
  Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentAccount, Roles } from '../auth/access';
import type { Account } from '../auth/session';
import {
  ActivityQuery, AssignTicketDto, ChangeStatusDto, CommentDto, CreateTicketDto, TicketQuery,
} from './tickets.dto';
import { TicketsService } from './tickets.service';

@Controller('tickets')
class TicketsController {
  constructor(private readonly tickets: TicketsService) { }

  @Get()
  list(@CurrentAccount() actor: Account, @Query() query: TicketQuery) {
    return this.tickets.list(actor, query);
  }

  @Post()
  create(@CurrentAccount() actor: Account, @Body() input: CreateTicketDto) {
    return this.tickets.create(actor, input);
  }

  @Get(':id')
  detail(@CurrentAccount() actor: Account, @Param('id', ParseIntPipe) id: number) {
    return this.tickets.detail(actor, id);
  }

  @Get(':id/activity')
  activity(
    @CurrentAccount() actor: Account,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ActivityQuery,
  ) {
    return this.tickets.activity(actor, id, query.before);
  }

  @Post(':id/comments')
  comment(
    @CurrentAccount() actor: Account,
    @Param('id', ParseIntPipe) id: number,
    @Body() input: CommentDto,
  ) {
    return this.tickets.comment(actor, id, input.body);
  }

  @Roles(Role.AGENT, Role.ADMIN)
  @Patch(':id/status')
  @HttpCode(204)
  updateStatus(
    @CurrentAccount() actor: Account,
    @Param('id', ParseIntPipe) id: number,
    @Body() input: ChangeStatusDto,
  ) {
    return this.tickets.changeStatus(actor, id, input.status);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/assignment')
  @HttpCode(204)
  assign(
    @CurrentAccount() actor: Account,
    @Param('id', ParseIntPipe) id: number,
    @Body() input: AssignTicketDto,
  ) {
    return this.tickets.assign(actor, id, input.assigneeId);
  }
}

@Module({ controllers: [TicketsController], providers: [TicketsService] })
export class TicketsModule { }
