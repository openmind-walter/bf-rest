import {
  Controller,
  Get
} from '@nestjs/common';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { MarketUpdateService } from './services/market.update.service';

@Controller('update-cache')

export class MarketUpdateController {
  constructor(
    private marketUpdateService:MarketUpdateService
  ) { }


  @Get('market')
  async marketUpdate() {
    try {
    await this.marketUpdateService.marketCataloguesUpdate()
      return new ApiResponseDto(ApiMessage.SUCCESS , ' market updated ');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('naviagation')
  async naviagationUpdate() {
    try {
      const response = await this.marketUpdateService.naviagationUpdate();
        return new ApiResponseDto(ApiMessage.SUCCESS, 'naviagation updated');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('active-sport')
  async activeSportUpdate() {
    try {
         await this.marketUpdateService.updateActiveSports();
        return new ApiResponseDto(ApiMessage.SUCCESS, "Active Sports updated");
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


}
