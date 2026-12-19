import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentAccount, Roles } from '../auth/access';
import type { Account } from '../auth/session';
import { UpdateUserDto, UserQuery } from './users.dto';
import { UsersService } from './users.service';

@Roles(Role.ADMIN)
@Controller('users')
class UsersController {
  constructor(private readonly users: UsersService) { }

  @Get()
  list(@Query() query: UserQuery) {
    return this.users.list(query);
  }

  @Get('agents')
  agents() {
    return this.users.agents();
  }

  @Patch(':id')
  update(@CurrentAccount() actor: Account, @Param('id', ParseUUIDPipe) id: string, @Body() input: UpdateUserDto) {
    return this.users.update(actor, id, input);
  }
}

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule { }
