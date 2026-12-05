import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { orderTransitionSchema } from './dto/orders.schemas';
import { OrdersService } from './orders.service';

@Controller('me/orders')
export class MeOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @RequirePermissions('orders.read')
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.orders.meList(auth, query);
  }

  @RequirePermissions('orders.read')
  @Get(':id')
  get(@CurrentAuth() auth: AccessClaims, @Param('id') id: string) {
    return this.orders.meGet(auth, id);
  }

  @RequirePermissions('orders.read')
  @Patch(':id/status')
  transition(
    @CurrentAuth() auth: AccessClaims,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.orders.meTransition(
      auth,
      id,
      orderTransitionSchema.parse(body),
    );
  }
}
