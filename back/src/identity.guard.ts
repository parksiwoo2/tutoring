import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from './users/users.service';
// Prevent a queued upload from crossing a session change between /me and POST.
@Injectable()
export class IdentityGuard implements CanActivate {
  constructor(private user: UsersService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const expected = req.get('X-Expected-User');
    if (expected && expected !== (await this.user.id()))
      throw new UnauthorizedException('사용자가 변경됐습니다.');
    return true;
  }
}
