import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { orderTransitionSchema } from './dto/orders.schemas';
import { OrdersService } from './orders.service';

@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @RequirePermissions('orders.read')
  @Get()
  list(@Query() query: unknown) {
    return this.orders.adminList(query);
  }

  @RequirePermissions('orders.read')
  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.adminGet(id);
  }

  @RequirePermissions('orders.read')
  @Patch(':id/status')
  transition(
    @CurrentAuth() auth: AccessClaims,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.orders.adminTransition(
      auth,
      id,
      orderTransitionSchema.parse(body),
    );
  }
}
