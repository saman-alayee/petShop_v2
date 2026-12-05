import { Module } from '@nestjs/common';
import {
  AdminPayoutsController,
  MePayoutsController,
  MeWalletController,
} from './wallet.controller';
import { WalletService } from './wallet.service';

@Module({
  controllers: [
    MeWalletController,
    MePayoutsController,
    AdminPayoutsController,
  ],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
