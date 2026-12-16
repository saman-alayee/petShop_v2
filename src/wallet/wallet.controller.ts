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
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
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
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'خلاصهٔ کیف پول',
    description:
      'وضعیت کیف پول فضای کاری فعلی، از جمله مانده و مبلغ قابل تسویه را نمایش می‌دهد.\n\nتوکن Bearer لازم است. مجوز لازم `wallet.read`.',
  })
  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.wallet.getWallet(auth);
  }

  @RequirePermissions('wallet.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'گردش کیف پول',
    description:
      'فهرست صفحه‌بندی‌شدهٔ ثبت‌های مالی کیف پول فضای کاری فعلی را برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `wallet.read`.',
  })
  @Get('transactions')
  transactions(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.wallet.listTransactions(auth, query);
  }
}

@Controller('me/payouts')
export class MePayoutsController {
  constructor(private readonly wallet: WalletService) {}

  @RequirePermissions('wallet.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'درخواست‌های تسویهٔ من',
    description:
      'فهرست درخواست‌های برداشت ثبت‌شده برای کیف پول فضای کاری فعلی و وضعیت آن‌ها را برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `wallet.read`.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.wallet.listMyPayouts(auth, query);
  }

  @RequirePermissions('payouts.request')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت درخواست تسویه',
    description:
      'مبلغ برداشت را از ماندهٔ قابل تسویه درخواست می‌کند. هدر `Idempotency-Key` لازم است.\n\nتوکن Bearer لازم است. مجوز لازم `payouts.request`.',
  })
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
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست تسویه‌ها برای مدیریت',
    description:
      'درخواست‌های تسویه را برای رسیدگی در پنل مدیریت، همراه با صفحه‌بندی و امکان فیلتر وضعیت، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `finance.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.wallet.adminListPayouts(query);
  }

  @RequirePermissions('payouts.decide')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت تصمیم تسویه',
    description:
      'وضعیت درخواست تسویهٔ مشخص را با تصمیم مدیریت به‌روز می‌کند. هدر `Idempotency-Key` لازم است.\n\nتوکن Bearer لازم است. مجوز لازم `payouts.decide`.',
  })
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
