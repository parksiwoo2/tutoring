import { Module } from '@nestjs/common';
import { HomeService } from './home.service';
import { HomeController } from './home.controller';
import { UsersModule } from '../users/users.module';
@Module({
  imports: [UsersModule],
  controllers: [HomeController],
  providers: [HomeService],
})
export class HomeModule {}
