import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AdminOrdersController } from './admin-orders.controller';
import { MeOrdersController } from './me-orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuditModule],
  controllers: [MeOrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
