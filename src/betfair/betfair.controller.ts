import { Controller, Get } from '@nestjs/common';
import { AuthBetfairService } from './services/auth.betfair.service';

@Controller('bf')
export class BetfairController {
  constructor(private authBetfairService: AuthBetfairService) { }

  @Get('token')
  async getSessionToken() {
    return await this.authBetfairService.getSessionKey();
  }
}
