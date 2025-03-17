import { BadRequestException, Controller, Get, NotFoundException, Param, ParseIntPipe, Query, UseInterceptors } from '@nestjs/common';
import { ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { NavigationService } from './services/navigation.service';
import { MarketEventService } from './services/marketevent.service';
import { CacheInterceptor, CacheTTL } from '@nestjs/cache-manager';
import { CacheIfNotEmptyInterceptor } from 'src/common/cacheIfNotEmpty.inter';
import { Localefilter } from './dto/localetFilter';
import { MarketCatalogService } from './services/market.catalog.service';


@ApiTags('Navigation')
@Controller('navigation')
// @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
// // @CacheTTL(10 * 1000)
export class NavigationController {
  constructor(private navigationService: NavigationService, private marketEventService: MarketEventService, private marketCatalogService: MarketCatalogService) { }
  @Get('sports')
  @ApiQuery({ name: 'domain_name', required: false, type: String })
  async getSports(@Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter;
      const data = await this.navigationService.getSports(locale);
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('sports/:id')
  async getSport(@Param('id') id: string, @Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter;
      const data = await this.navigationService.getSport(id, locale);
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('group/:id')
  async getGroup(@Param('id') id: string, @Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter;
      const data = await await this.navigationService.getGroup(id, locale);
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }


  @Get('event/:id')
  async getEvent(@Param('id') id: string, @Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter;
      const data = await await this.navigationService.getEvent(id, locale);
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }



  @Get('event-market/:id')
  async getEventMarket(@Param('id') id: string, @Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter
      const data = await await this.marketEventService.getEventMarket(id, locale);
      if (!data) {
        throw new NotFoundException(`Event markets with id not found`);
      }
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return err.status == 404 ? new ApiResponseDto(ApiMessage.FAILURE, err.message) : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('market-event/:marketId')
  async getMarketEvent(@Param('marketId') marketId: string, @Query() locaFilter: Localefilter) {
    try {
      const { locale } = locaFilter
      const data = await await this.navigationService.getEventsOfMarket(marketId, locale);
      if (!data) {
        throw new NotFoundException(`Event markets with id not found`);
      }
      return new ApiResponseDto(ApiMessage.SUCCESS, data);
    } catch (err) {
      return err.status == 404 ? new ApiResponseDto(ApiMessage.FAILURE, err.message) : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('search')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(30 * 1000)
  @ApiQuery({ name: 'page', required: true, type: Number, description: 'Page number', example: 1 })
  @ApiQuery({ name: 'size', required: true, type: Number, description: 'Page size', example: 20 })
  @ApiQuery({ name: 'keyword', required: false, type: String, description: 'Search keyword' })
  @ApiQuery({ name: 'eventTypeIds', required: false, type: String, description: 'event Type Ids separeted by ,' })
  @ApiResponse({ status: 200, description: 'Search successful.', type: ApiResponseDto })
  @ApiResponse({ status: 500, description: 'Something went wrong.' })
  async getSearchEventsRace(
    @Query('page') page: number,
    @Query('size') size: number,
    @Query('keyword') keyword: string = '',
    @Query('eventTypeIds') eventTypeIds: string,
    @Query() locaFilter: Localefilter) {
    const { locale } = locaFilter
    if (Number(page) <= 0) {
      throw new BadRequestException('Page must be a positive number.');
    }
    if ((Number(size) <= 0)) {
      throw new BadRequestException('Size must be a positive number.');
    }
    if (!keyword?.trim()) {
      return new ApiResponseDto(ApiMessage.SUCCESS, []);  // Return an empty array or object
    }

    try {

      const response = await this.navigationService.search(this.marketCatalogService, Number(page), Number(size), keyword, eventTypeIds, locale);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


}



