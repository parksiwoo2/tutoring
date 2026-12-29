import { Controller, Get, Header } from '@nestjs/common';
import { HomeService } from './home.service';
@Controller('api/home')
export class HomeController {
  constructor(private service: HomeService) {}
  @Get() @Header('Cache-Control', 'private, no-store') home() {
    return this.service.home();
  }
}
