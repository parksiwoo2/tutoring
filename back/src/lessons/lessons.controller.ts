import { Controller, Get, Put, Param, Query, Body } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { CompletionDto, LessonQueryDto } from './dto/lesson.dto';
@Controller('api/lessons')
export class LessonsController {
  constructor(private service: LessonsService) {}
  @Get() list(@Query() q: LessonQueryDto) {
    return this.service.list(q.mode);
  }
  @Get(':id') detail(@Param('id') id: string) {
    return this.service.detail(id);
  }
  @Put(':id/completion') completion(
    @Param('id') id: string,
    @Body() body: CompletionDto,
  ) {
    return this.service.completion(id, body?.completed);
  }
}
