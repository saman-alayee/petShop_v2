import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { validation } from '../common/problems/problem';
import { payoutDecisionSchema, payoutInputSchema } from './dto/wallet.schemas';
import { WalletService } from './wallet.service';

@Controller('me/wallet')
export class MeWalletController {
  constructor(private readonly wallet: WalletService) {}

  @RequirePermissions('wallet.read')
  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.wallet.getWallet(auth);
  }

  @RequirePermissions('wallet.read')
  @Get('transactions')
  transactions(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.wallet.listTransactions(auth, query);
  }
}

@Controller('me/payouts')
export class MePayoutsController {
  constructor(private readonly wallet: WalletService) {}

  @RequirePermissions('wallet.read')
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.wallet.listMyPayouts(auth, query);
  }

  @RequirePermissions('payouts.request')
  @Post()
  request(
    @CurrentAuth() auth: AccessClaims,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw validation([{ field: 'Idempotency-Key', code: 'required' }]);
    }
    return this.wallet.requestPayout(
      auth,
      payoutInputSchema.parse(body).amountToman,
      idempotencyKey.trim(),
    );
  }
}

@Controller('admin/payouts')
export class AdminPayoutsController {
  constructor(private readonly wallet: WalletService) {}

  @RequirePermissions('finance.read')
  @Get()
  list(@Query() query: unknown) {
    return this.wallet.adminListPayouts(query);
  }

  @RequirePermissions('payouts.decide')
  @Patch(':id')
  decide(
    @CurrentAuth() auth: AccessClaims,
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw validation([{ field: 'Idempotency-Key', code: 'required' }]);
    }
    return this.wallet.adminDecidePayout(
      auth,
      id,
      payoutDecisionSchema.parse(body),
      idempotencyKey.trim(),
    );
  }
}
