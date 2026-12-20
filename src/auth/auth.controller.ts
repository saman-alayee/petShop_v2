import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import type { Request } from 'express';
import { NEW_PASSWORD_LENGTH } from '../common/crypto/password';
import { Public } from './decorators/auth.decorators';
import {
  credentialInputSchema,
  profileInputSchema,
  recoveryInputSchema,
  refreshInputSchema,
  resetInputSchema,
  tokenInputSchema,
} from './dto/auth.schemas';
import { AuthService } from './services/auth.service';

class ProfileDto extends createZodDto(profileInputSchema) {}
class CredentialDto extends createZodDto(credentialInputSchema) {}
class RecoveryDto extends createZodDto(recoveryInputSchema) {}
class ResetDto extends createZodDto(resetInputSchema) {}
class TokenDto extends createZodDto(tokenInputSchema) {}
class RefreshDto extends createZodDto(refreshInputSchema) {}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  @ApiOperation({
    summary: 'ورود ایمیلی حساب قدیمی',
    description:
      'فقط برای حساب قدیمی بدون شمارهٔ متصل. ایمیل را در `identifier` همراه رمز بفرستید تا توکن ورود دریافت کنید و شماره را با مسیرهای اتصال تأیید کنید.\n\nدسترسی عمومی.',
    deprecated: true,
  })
  signIn(@Body(ZodValidationPipe) body: CredentialDto, @Req() req: Request) {
    return this.auth.signIn(body, {
      ip: req.ip,
      requestId: (req as Request & { requestId?: string }).requestId,
    });
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'خروج از نشست فعلی',
    description:
      'خانوادهٔ توکن نشست فعلی را باطل می‌کند. پس از پاسخ `204` فرانت توکن‌های همان نشست را پاک کند.\n\nتوکن Bearer لازم است.',
  })
  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.auth.signOut(authorization);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'بررسی اعتبار نشست',
    description:
      'برای بازیابی وضعیت نشست با توکن دسترسی. شناسهٔ کاربر، نقش، وضعیت و زمان انقضا را برمی‌گرداند.\n\nتوکن Bearer لازم است.',
  })
  @Get('session')
  session(@Headers('authorization') authorization?: string) {
    return this.auth.getSession(authorization);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'دریافت پروفایل کاربر فعلی',
    description:
      'برای نمایش پروفایل و اطلاعات ثبت‌شدهٔ کاربر واردشده، از جمله شماره، نام، ایمیل و آدرس در صورت وجود.\n\nتوکن Bearer لازم است.',
  })
  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    return this.auth.getMe(authorization);
  }

  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({
    summary: 'تکمیل یا ویرایش پروفایل',
    description:
      'فیلدهای اختیاری `firstName`، `lastName`، `email` و `address` را پس از ورود به‌روز می‌کند. فقط فیلدهای موردنظر را بفرستید.\n\nتوکن Bearer لازم است.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        firstName: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          nullable: true,
        },
        lastName: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          nullable: true,
        },
        email: {
          type: 'string',
          format: 'email',
          maxLength: 254,
          nullable: true,
        },
        address: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          nullable: true,
        },
      },
    },
  })
  updateProfile(
    @Body() body: ProfileDto,
    @Headers('authorization') authorization?: string,
  ) {
    return this.auth.updateProfile(body, authorization);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'دریافت مجوزهای مؤثر کاربر',
    description:
      'برای تشخیص قابلیت‌های مجاز در رابط کاربری. نقش و فهرست مجوزهای مؤثر حساب فعلی را برمی‌گرداند.\n\nتوکن Bearer لازم است.',
  })
  @Get('permissions')
  permissions(@Headers('authorization') authorization?: string) {
    return this.auth.getPermissions(authorization);
  }

  @Public()
  @ApiOperation({
    summary: 'نوسازی توکن‌های نشست',
    description:
      'با `refreshToken` معتبر، توکن دسترسی و توکن نوسازی تازه می‌گیرید. توکن نوسازی قبلی را با مقدار جدید جایگزین کنید.\n\nدسترسی عمومی.',
  })
  @Post('token/refresh')
  @HttpCode(200)
  refresh(@Body(ZodValidationPipe) body: RefreshDto) {
    return this.auth.refresh(body);
  }

  @Public()
  @ApiOperation({
    summary: 'درخواست بازیابی رمز از طریق ایمیل',
    description:
      'برای حساب دارای ایمیل ورود، درخواست ارسال توکن بازیابی می‌دهد. پاسخ `202` وجود حساب را تأیید نمی‌کند.\n\nدسترسی عمومی.',
  })
  @Post('recovery')
  @HttpCode(202)
  recovery(@Body(ZodValidationPipe) body: RecoveryDto) {
    return this.auth.recovery(body);
  }

  @Public()
  @ApiOperation({
    summary: 'تعیین رمز جدید با توکن بازیابی',
    description:
      'توکن بازیابی و رمز جدید ۸ تا ۱۶ کاراکتری را دریافت می‌کند. پس از موفقیت نشست‌های قبلی حساب باطل می‌شوند.\n\nدسترسی عمومی.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        token: { type: 'string', minLength: 16, maxLength: 2048 },
        password: { type: 'string', format: 'password', ...NEW_PASSWORD_LENGTH },
      },
      required: ['token', 'password'],
    },
  })
  @Post('reset')
  @HttpCode(200)
  reset(@Body(ZodValidationPipe) body: ResetDto) {
    return this.auth.reset(body);
  }

  @Public()
  @ApiOperation({
    summary: 'تأیید آدرس ایمیل',
    description:
      'توکن ارسال‌شده به ایمیل را مصرف می‌کند و ایمیل حساب مربوط را تأیید می‌کند.\n\nدسترسی عمومی.',
  })
  @Post('verify')
  @HttpCode(200)
  verify(@Body(ZodValidationPipe) body: TokenDto) {
    return this.auth.verify(body);
  }

  @Public()
  @ApiOperation({
    summary: 'ارسال دوبارهٔ توکن تأیید ایمیل',
    description:
      'برای درخواست دوبارهٔ ایمیل تأیید به حساب واجد شرایط. پاسخ `202` وجود حساب را تأیید نمی‌کند.\n\nدسترسی عمومی.',
  })
  @Post('verify/resend')
  @HttpCode(202)
  resend(@Body(ZodValidationPipe) body: RecoveryDto) {
    return this.auth.resendVerification(body);
  }
}
