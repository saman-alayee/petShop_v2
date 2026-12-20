import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { createZodDto } from 'nestjs-zod';
import { NEW_PASSWORD_LENGTH } from '../common/crypto/password';
import { CurrentAuth, Public } from './decorators/auth.decorators';
import {
  phoneLinkRequestSchema,
  phoneRequestSchema,
  phoneSignUpRequestSchema,
  phoneSignUpVerifySchema,
  phoneVerifySchema,
} from './dto/phone-auth.schemas';
import { roleSchema } from './dto/auth.schemas';
import { PhoneAuthService } from './services/phone-auth.service';
import type { AccessClaims } from './services/token.service';

class PhoneRequestDto extends createZodDto(phoneRequestSchema) {}
class PhoneVerifyDto extends createZodDto(phoneVerifySchema) {}
class PhoneLinkRequestDto extends createZodDto(phoneLinkRequestSchema) {}
class PhoneSignUpRequestDto extends createZodDto(phoneSignUpRequestSchema) {}
class PhoneSignUpVerifyDto extends createZodDto(phoneSignUpVerifySchema) {}

type AuthRequest = Request & { requestId?: string };

function requestMetadata(req: AuthRequest) {
  return { ip: req.ip, requestId: req.requestId };
}

const phoneNumberField = {
  type: 'string',
  maxLength: 32,
  example: '09123456789',
  description: 'Iranian mobile number. Local and +98 formats are accepted.',
};
const codeField = {
  type: 'string',
  example: '012345',
  description: 'Six-digit SMS code, including leading zeroes.',
};
const phoneBody = {
  type: 'object',
  properties: { phoneNumber: phoneNumberField },
  required: ['phoneNumber'],
  additionalProperties: false,
};
const verifyBody = {
  ...phoneBody,
  properties: { ...phoneBody.properties, code: codeField },
  required: ['phoneNumber', 'code'],
};
const acceptedBody = {
  type: 'object',
  properties: { accepted: { type: 'boolean', example: true } },
  required: ['accepted'],
};
const sessionProperties = {
  userId: { type: 'string' },
  role: { type: 'string', enum: roleSchema.options },
  status: { type: 'string', enum: ['active'] },
  expiresAt: { type: 'string', format: 'date-time' },
  accessToken: { type: 'string' },
  accessTokenExpiresAt: { type: 'string', format: 'date-time' },
  refreshToken: { type: 'string' },
  refreshTokenExpiresAt: { type: 'string', format: 'date-time' },
};
const sessionBody = {
  type: 'object',
  properties: { ...sessionProperties, providerId: { type: 'string' } },
  required: Object.keys(sessionProperties),
};
const passwordField = {
  type: 'string',
  format: 'password',
  minLength: 1,
  maxLength: 128,
};
const passwordBody = {
  ...phoneBody,
  properties: { ...phoneBody.properties, password: passwordField },
  required: ['phoneNumber', 'password'],
};
const registrationTokenField = { type: 'string', minLength: 43, maxLength: 43 };

@ApiTags('auth')
@Controller('auth/phone')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@ApiResponse({ status: 422, description: 'Invalid request body.' })
@ApiResponse({ status: 429, description: 'Request rate limit exceeded.' })
export class PhoneAuthController {
  constructor(private readonly phoneAuth: PhoneAuthService) {}

  @Public()
  @Post('sign-up/request')
  @HttpCode(202)
  @ApiOperation({
    summary: 'درخواست کد ثبت‌نام با موبایل',
    description:
      'مرحلهٔ اول ساخت حساب. شماره و رمز ثابت ۸ تا ۱۶ کاراکتری را بفرستید و `registrationToken` را برای مرحلهٔ تأیید نگه دارید.\n\nدسترسی عمومی.',
  })
  @ApiBody({
    schema: {
      ...passwordBody,
      properties: {
        ...passwordBody.properties,
        password: { ...passwordField, ...NEW_PASSWORD_LENGTH },
      },
    },
  })
  @ApiAcceptedResponse({
    schema: {
      ...acceptedBody,
      properties: {
        ...acceptedBody.properties,
        registrationToken: registrationTokenField,
      },
      required: ['accepted', 'registrationToken'],
    },
  })
  @ApiResponse({ status: 409, description: 'Number already registered.' })
  @ApiResponse({
    status: 503,
    description: 'SMS delivery service unavailable.',
  })
  requestSignUp(@Body() body: PhoneSignUpRequestDto) {
    return this.phoneAuth.requestSignUp(body.phoneNumber, body.password);
  }

  @Public()
  @Post('sign-up/verify')
  @HttpCode(201)
  @ApiOperation({
    summary: 'تأیید ثبت‌نام و صدور نشست',
    description:
      'شماره، کد پیامک و `registrationToken` آخرین درخواست را بفرستید. در صورت موفقیت، حساب ساخته می‌شود و پاسخ `201` شامل توکن‌های ورود است.\n\nدسترسی عمومی.',
  })
  @ApiBody({
    schema: {
      ...verifyBody,
      properties: {
        ...verifyBody.properties,
        registrationToken: registrationTokenField,
      },
      required: [...verifyBody.required, 'registrationToken'],
    },
  })
  @ApiCreatedResponse({ schema: sessionBody })
  @ApiResponse({
    status: 401,
    description: 'Invalid or expired code or registration token.',
  })
  @ApiResponse({ status: 409, description: 'Number already registered.' })
  verifySignUp(@Body() body: PhoneSignUpVerifyDto, @Req() req: AuthRequest) {
    return this.phoneAuth.verifySignUp(
      body.phoneNumber,
      body.code,
      body.registrationToken,
      requestMetadata(req),
    );
  }

  @Public()
  @Post('sign-in/password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'ورود با شماره و رمز ثابت',
    description:
      'برای حسابی که شماره‌اش تأیید شده است. شماره و رمز ثابت را بفرستید تا توکن دسترسی و نوسازی دریافت کنید.\n\nدسترسی عمومی.',
  })
  @ApiBody({ schema: passwordBody })
  @ApiOkResponse({ schema: sessionBody })
  @ApiResponse({ status: 401, description: 'Invalid number or password.' })
  @ApiResponse({
    status: 403,
    description: 'Account sign-in requirements not met.',
  })
  signInWithPassword(
    @Body() body: PhoneLinkRequestDto,
    @Req() req: AuthRequest,
  ) {
    return this.phoneAuth.signInWithPassword(
      body.phoneNumber,
      body.password,
      requestMetadata(req),
    );
  }

  @Public()
  @Post('sign-in/request')
  @HttpCode(202)
  @ApiOperation({
    summary: 'درخواست کد ورود پیامکی',
    description:
      'مرحلهٔ اول ورود با OTP برای حساب موجود. شماره را بفرستید. پاسخ `202` به معنی پذیرفتن درخواست است.\n\nدسترسی عمومی.',
  })
  @ApiBody({ schema: phoneBody })
  @ApiAcceptedResponse({
    description: 'Request accepted. An SMS is sent to eligible accounts.',
    schema: acceptedBody,
  })
  @ApiResponse({
    status: 503,
    description: 'SMS delivery service unavailable.',
  })
  requestSignIn(@Body() body: PhoneRequestDto) {
    return this.phoneAuth.requestSignIn(body.phoneNumber);
  }

  @Public()
  @Post('sign-in/verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'تأیید کد ورود پیامکی',
    description:
      'شماره و کد شش‌رقمی آخرین درخواست ورود را بفرستید. کد معتبر یک‌بار مصرف است و نشست جدید صادر می‌کند.\n\nدسترسی عمومی.',
  })
  @ApiBody({ schema: verifyBody })
  @ApiOkResponse({
    description:
      'Signed in with the standard access and refresh token response.',
    schema: sessionBody,
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired code.' })
  @ApiResponse({
    status: 403,
    description: 'Account sign-in requirements not met.',
  })
  verifySignIn(@Body() body: PhoneVerifyDto, @Req() req: AuthRequest) {
    return this.phoneAuth.verifySignIn(
      body.phoneNumber,
      body.code,
      requestMetadata(req),
    );
  }

  @ApiBearerAuth()
  @Post('link/request')
  @HttpCode(202)
  @ApiOperation({
    summary: 'درخواست کد اتصال شماره به حساب قدیمی',
    description:
      'با نشست حساب قدیمی بدون شماره وارد شوید و شمارهٔ موردنظر و رمز فعلی حساب را بفرستید تا کد اتصال ارسال شود.\n\nتوکن Bearer لازم است.',
  })
  @ApiBody({
    schema: {
      ...phoneBody,
      properties: {
        ...phoneBody.properties,
        password: {
          type: 'string',
          format: 'password',
          minLength: 1,
          maxLength: 128,
        },
      },
      required: ['phoneNumber', 'password'],
    },
  })
  @ApiAcceptedResponse({
    description: 'Link code requested.',
    schema: acceptedBody,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid session or account password.',
  })
  @ApiResponse({
    status: 409,
    description: 'Number already linked to another account.',
  })
  @ApiResponse({
    status: 503,
    description: 'SMS delivery service unavailable.',
  })
  requestLink(
    @CurrentAuth() auth: AccessClaims,
    @Body() body: PhoneLinkRequestDto,
  ) {
    return this.phoneAuth.requestLink(
      auth.userId,
      body.phoneNumber,
      body.password,
    );
  }

  @ApiBearerAuth()
  @Post('link/verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'تأیید اتصال شماره به حساب قدیمی',
    description:
      'در همان نشست، شماره و کد اتصال را بفرستید. شماره روی حساب ذخیره می‌شود و برای ورودهای بعدی با موبایل قابل استفاده است.\n\nتوکن Bearer لازم است.',
  })
  @ApiBody({ schema: verifyBody })
  @ApiOkResponse({
    description: 'The verified mobile number.',
    schema: phoneBody,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid session or invalid or expired code.',
  })
  @ApiResponse({
    status: 409,
    description: 'Account changed or the number is already linked.',
  })
  verifyLink(@CurrentAuth() auth: AccessClaims, @Body() body: PhoneVerifyDto) {
    return this.phoneAuth.verifyLink(auth.userId, body.phoneNumber, body.code);
  }
}
