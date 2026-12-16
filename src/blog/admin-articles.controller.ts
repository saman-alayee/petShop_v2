import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { BlogService } from './blog.service';

@Controller('admin/articles')
export class AdminArticlesController {
  constructor(private readonly blog: BlogService) {}

  @RequirePermissions('blog.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست مقالات برای مدیریت',
    description:
      'مقالات را برای پنل تحریریه، شامل موارد در وضعیت‌های مختلف انتشار، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `blog.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.blog.adminList(query);
  }

  @RequirePermissions('blog.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات مقاله برای مدیریت',
    description:
      'متن و اطلاعات مقالهٔ مشخص را برای بررسی یا ویرایش در پنل تحریریه برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `blog.read`.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.adminGet(idOrSlug);
  }

  @RequirePermissions('blog.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ساخت مقاله',
    description:
      'مقالهٔ جدید را از اطلاعات ورودی در پنل تحریریه ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `blog.create`.',
  })
  @Post()
  create(@Body() body: unknown) {
    return this.blog.adminCreate(body);
  }

  @RequirePermissions('blog.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش مقاله',
    description:
      'متن و مشخصات مقالهٔ موجود را با شناسه یا نامک به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `blog.update`.',
  })
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.blog.adminUpdate(idOrSlug, body);
  }

  @RequirePermissions('blog.publish')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'انتشار مقاله',
    description:
      'وضعیت مقالهٔ مشخص را به منتشرشده تغییر می‌دهد تا در وبلاگ عمومی قابل مشاهده باشد.\n\nتوکن Bearer لازم است. مجوز لازم `blog.publish`.',
  })
  @Patch(':idOrSlug/publish')
  publish(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.adminPublish(idOrSlug);
  }

  @RequirePermissions('blog.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف مقاله',
    description:
      'مقالهٔ مشخص را به‌صورت منطقی حذف می‌کند و از فهرست عادی خارج می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `blog.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.blog.adminDelete(idOrSlug);
    return { ok: true };
  }
}
