import {
  Controller,
  Get
} from '@nestjs/common';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { MarketUpdateService } from './services/market.update.service';
import { ApiTags } from '@nestjs/swagger';
@ApiTags('Update Cache')
@Controller('update-cache')
export class MarketUpdateController {
  constructor(
    private marketUpdateService: MarketUpdateService
  ) { }


  @Get('market')
  async marketUpdate() {
    try {
      this.marketUpdateService.marketCataloguesUpdate()
      return new ApiResponseDto(ApiMessage.SUCCESS, ' market updated ');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('naviagation')
  async naviagationUpdate() {
    try {
      this.marketUpdateService.naviagationUpdate();
      return new ApiResponseDto(ApiMessage.SUCCESS, 'naviagation updated');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('active-sport')
  async activeSportUpdate() {
    try {
      this.marketUpdateService.updateActiveSports();
      return new ApiResponseDto(ApiMessage.SUCCESS, "Active Sports updated");
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('white-labels-active-sport')
  async whiteLabelsActiveSportUpdate() {
    try {
      this.marketUpdateService.whiteLabelsActiveSportUpdate();
      return new ApiResponseDto(ApiMessage.SUCCESS, "Active white labels active sport updated");
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


}
