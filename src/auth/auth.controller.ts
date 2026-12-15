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
    summary: 'Sign in to a legacy account before linking its mobile number',
    deprecated: true,
  })
  signIn(@Body(ZodValidationPipe) body: CredentialDto, @Req() req: Request) {
    return this.auth.signIn(body, {
      ip: req.ip,
      requestId: (req as Request & { requestId?: string }).requestId,
    });
  }

  @ApiBearerAuth()
  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.auth.signOut(authorization);
  }

  @ApiBearerAuth()
  @Get('session')
  session(@Headers('authorization') authorization?: string) {
    return this.auth.getSession(authorization);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    return this.auth.getMe(authorization);
  }

  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: 'Update the signed-in user’s profile' })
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
  @Get('permissions')
  permissions(@Headers('authorization') authorization?: string) {
    return this.auth.getPermissions(authorization);
  }

  @Public()
  @Post('token/refresh')
  @HttpCode(200)
  refresh(@Body(ZodValidationPipe) body: RefreshDto) {
    return this.auth.refresh(body);
  }

  @Public()
  @Post('recovery')
  @HttpCode(202)
  recovery(@Body(ZodValidationPipe) body: RecoveryDto) {
    return this.auth.recovery(body);
  }

  @Public()
  @Post('reset')
  @HttpCode(200)
  reset(@Body(ZodValidationPipe) body: ResetDto) {
    return this.auth.reset(body);
  }

  @Public()
  @Post('verify')
  @HttpCode(200)
  verify(@Body(ZodValidationPipe) body: TokenDto) {
    return this.auth.verify(body);
  }

  @Public()
  @Post('verify/resend')
  @HttpCode(202)
  resend(@Body(ZodValidationPipe) body: RecoveryDto) {
    return this.auth.resendVerification(body);
  }
}
