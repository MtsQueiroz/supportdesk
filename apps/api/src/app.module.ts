import { Controller, Get, Module } from '@nestjs/common';
import { Public } from './auth/access';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DatabaseModule } from './database/database.module';
import { PrismaService } from './database/prisma.service';
import { TicketsModule } from './tickets/tickets.module';
import { UsersModule } from './users/users.module';

@Controller('health')
class HealthController {
  constructor(private readonly prisma: PrismaService) { }

  @Public()
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

@Module({
  imports: [DatabaseModule, AuthModule, UsersModule, TicketsModule, DashboardModule],
  controllers: [HealthController],
})
export class AppModule { }
