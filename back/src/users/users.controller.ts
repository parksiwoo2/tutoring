import { Controller, Get, Patch, Body, Header } from '@nestjs/common';
import { UsersService } from './users.service';
import { SettingsDto } from './dto/settings.dto';
@Controller('api/me')
export class UsersController {
  constructor(private users: UsersService) {}
  @Get() @Header('Cache-Control', 'private, no-store') async me() {
    return { id: await this.users.id() };
  }
  @Patch('practice-settings') settings(@Body() body: SettingsDto) {
    return this.users.settings(body);
  }
}
