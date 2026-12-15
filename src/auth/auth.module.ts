import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthGuard } from './guards/auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { AuthService } from './services/auth.service';
import { TokenService } from './services/token.service';
import { PhoneAuthController } from './phone-auth.controller';
import { MelipayamakService } from './services/melipayamak.service';
import { PhoneAuthService } from './services/phone-auth.service';

@Module({
  controllers: [AuthController, PhoneAuthController],
  providers: [
    AuthService,
    PhoneAuthService,
    MelipayamakService,
    TokenService,
    AuthGuard,
    PermissionsGuard,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [AuthService, TokenService, AuthGuard, PermissionsGuard],
})
export class AuthModule {}
