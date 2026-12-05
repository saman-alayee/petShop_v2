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
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { BlogService } from './blog.service';

@Controller('admin/articles')
export class AdminArticlesController {
  constructor(private readonly blog: BlogService) {}

  @RequirePermissions('blog.read')
  @Get()
  list(@Query() query: unknown) {
    return this.blog.adminList(query);
  }

  @RequirePermissions('blog.read')
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.adminGet(idOrSlug);
  }

  @RequirePermissions('blog.create')
  @Post()
  create(@Body() body: unknown) {
    return this.blog.adminCreate(body);
  }

  @RequirePermissions('blog.update')
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.blog.adminUpdate(idOrSlug, body);
  }

  @RequirePermissions('blog.publish')
  @Patch(':idOrSlug/publish')
  publish(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.adminPublish(idOrSlug);
  }

  @RequirePermissions('blog.delete')
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.blog.adminDelete(idOrSlug);
    return { ok: true };
  }
}
