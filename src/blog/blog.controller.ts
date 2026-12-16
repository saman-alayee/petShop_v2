import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { BlogService } from './blog.service';

@Controller('blog/posts')
export class BlogPostsController {
  constructor(private readonly blog: BlogService) {}

  @Public()
  @ApiOperation({
    summary: 'فهرست مقالات منتشرشده',
    description:
      'مقالات منتشرشده را برای وبلاگ، همراه با فیلتر دسته و صفحه‌بندی، برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.blog.listPublic(query);
  }

  @Public()
  @ApiOperation({
    summary: 'دریافت مقالهٔ منتشرشده',
    description:
      'محتوای مقالهٔ منتشرشده را بر اساس شناسه یا نامک برای صفحهٔ مطالعه برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.getPublic(idOrSlug);
  }
}
