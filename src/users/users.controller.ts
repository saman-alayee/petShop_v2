import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { UsersService } from './users.service';

@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('users.read')
  @Get()
  list(@Query() query: unknown) {
    return this.users.listUsers(query);
  }

  @RequirePermissions('users.read')
  @Patch(':id')
  patch(@Param('id') id: string, @Body() body: unknown) {
    return this.users.patchUser(id, body);
  }
}

@Controller('admin/providers')
export class AdminProvidersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('users.read')
  @Get()
  list() {
    return this.users.listProviders();
  }
}

@Controller('admin/sellers')
export class AdminSellersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('sellers.read')
  @Get()
  list() {
    return this.users.listSellers();
  }
}
