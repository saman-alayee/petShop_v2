import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorators';
import { BlogService } from './blog.service';

@Controller('blog/posts')
export class BlogPostsController {
  constructor(private readonly blog: BlogService) {}

  @Public()
  @Get()
  list(@Query() query: unknown) {
    return this.blog.listPublic(query);
  }

  @Public()
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.blog.getPublic(idOrSlug);
  }
}
