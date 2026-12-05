import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import { parseEnv, type Env } from './config/env.schema';
import { ProblemFilter } from './common/filters/problem.filter';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { AuditModule } from './audit/audit.module';
import { MailModule } from './mail/mail.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { ProductsModule } from './products/products.module';
import { PetsModule } from './pets/pets.module';
import { SheltersModule } from './shelters/shelters.module';
import { OrdersModule } from './orders/orders.module';
import { WalletModule } from './wallet/wallet.module';
import { ModerationModule } from './moderation/moderation.module';
import { BlogModule } from './blog/blog.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { CategoriesModule } from './categories/categories.module';
import { MediaModule } from './media/media.module';
import { ShoppingModule } from './shopping/shopping.module';
import { UsersModule } from './users/users.module';
import { EngagementModule } from './engagement/engagement.module';
import { ActivityModule } from './activity/activity.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (raw) => parseEnv(raw as NodeJS.ProcessEnv),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => [
        {
          ttl: config.get('RATE_LIMIT_TTL_SECONDS', { infer: true }) * 1000,
          limit: config.get('RATE_LIMIT_LIMIT', { infer: true }),
        },
      ],
    }),
    PrismaModule,
    RedisModule,
    AuditModule,
    MailModule,
    AuthModule,
    HealthModule,
    CategoriesModule,
    ProductsModule,
    PetsModule,
    SheltersModule,
    OrdersModule,
    WalletModule,
    ModerationModule,
    BlogModule,
    AnalyticsModule,
    MediaModule,
    ShoppingModule,
    UsersModule,
    EngagementModule,
    ActivityModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ProblemFilter },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
