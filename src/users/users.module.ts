import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  AdminProvidersController,
  AdminSellersController,
  AdminUsersController,
} from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule],
  controllers: [
    AdminUsersController,
    AdminProvidersController,
    AdminSellersController,
  ],
  providers: [UsersService],
})
export class UsersModule {}
