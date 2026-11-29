import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from '../users/users.module';
import { ProjectsController } from './projects.controller';

@Module({
  imports: [PrismaModule, AuthModule, UsersModule],
  controllers: [ProjectsController],
})
export class ProjectsModule {}
