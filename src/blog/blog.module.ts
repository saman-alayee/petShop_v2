import { Module } from '@nestjs/common';
import { AdminArticlesController } from './admin-articles.controller';
import { BlogPostsController } from './blog.controller';
import { BlogService } from './blog.service';

@Module({
  controllers: [BlogPostsController, AdminArticlesController],
  providers: [BlogService],
})
export class BlogModule {}
