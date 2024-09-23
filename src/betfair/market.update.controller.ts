import {
  Controller,
  Get,
  OnModuleInit
} from '@nestjs/common';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
@ApiTags('Update Cache')
@Controller('update-cache')
export class MarketUpdateController implements OnModuleInit {
  constructor(
    @InjectQueue('marketupdate') private marketUpdateQueue: Queue
  ) { }
  async onModuleInit() {
    this.activeSportUpdate()
    this.naviagationUpdate();
    this.marketUpdate();
    this.whiteLabelsActiveSportUpdate();
  }


  @Get('market')
  async marketUpdate() {
    try {

      this.marketUpdateQueue.add('update-market-catalogues', {}, {
        removeOnComplete: true,
        removeOnFail: true,
      });
      return new ApiResponseDto(ApiMessage.SUCCESS, ' market updated ');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('naviagation')
  async naviagationUpdate() {
    try {
      this.marketUpdateQueue.add('update-navigation', {}, {
        removeOnComplete: true,
        removeOnFail: true,
      });
      return new ApiResponseDto(ApiMessage.SUCCESS, 'naviagation updated');
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('active-sport')
  async activeSportUpdate() {
    try {
      this.marketUpdateQueue.add('update-active-sport', {}, {
        removeOnComplete: true,
        removeOnFail: true,
      });
      return new ApiResponseDto(ApiMessage.SUCCESS, "Active Sports updated");
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('white-labels-active-sport')
  async whiteLabelsActiveSportUpdate() {
    try {
      this.marketUpdateQueue.add('update-white-labels-active-sport', {}, {
        removeOnComplete: true,
        removeOnFail: true,
      });
      return new ApiResponseDto(ApiMessage.SUCCESS, "Active white labels active sport updated");
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


}
