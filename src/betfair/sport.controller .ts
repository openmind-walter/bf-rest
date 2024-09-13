import {
  Controller,
  Get,  Param,

} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { SportService } from './services/sport.service';

@ApiTags('Sport')
@Controller('sport')

export class SportController {
  constructor(
    private sportService: SportService
  ) { }


  @Get('')
  async getSports() {
    try {
      const response = await this.sportService.getCachedSports();
  
        return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('/:eventTypeId')
  async getSport(@Param('eventTypeId') eventTypeId: string) {
    try {
      const response = await this.sportService.getSportBySportId(eventTypeId)
      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'sport not found', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  
  @Get('whilte-label/:domainName')
  async getSportOfDomainName(@Param('domainName') domainName: string) {
    try {
      const response = await this.sportService. getSportOfDomainName(domainName)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


}
