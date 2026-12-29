import {
  Controller,
  Header,
  Get,
  Param,
  Res,
  Post,
  UseInterceptors,
  UploadedFile,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { RecordingsService } from './recordings.service';
import { CreateRecordingDto } from './dto/create-recording.dto';
@Controller('api/recordings')
export class RecordingsController {
  constructor(private service: RecordingsService) {}
  @Get() @Header('Cache-Control', 'private, no-store') list() {
    return this.service.list();
  }
  @Get(':id') @Header('Cache-Control', 'private, no-store') detail(
    @Param('id') id: string,
  ) {
    return this.service.detail(id);
  }
  @Get(':id/audio') audio(@Param('id') id: string, @Res() res: Response) {
    return this.service.audio(id, res);
  }
  @Post()
  @UseInterceptors(
    FileInterceptor('audio', {
      limits: {
        fileSize: 32 * 1024 * 1024,
        files: 1,
        fields: 9,
        fieldSize: 1024,
      },
    }),
  )
  save(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: CreateRecordingDto,
  ) {
    return this.service.save(file, body);
  }
}
