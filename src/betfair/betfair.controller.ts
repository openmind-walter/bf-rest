import {
  Controller,
  DefaultValuePipe,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Query,
  UseInterceptors,
  UsePipes,
  ValidationPipe
} from '@nestjs/common';

import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { GetSportsMatchOddsAndWinHighlightsQueryDto } from './dto/getMarkets';
import { MarketStatusFilter } from './dto/marketStatusFilter';
import { AuthBetfairService } from './services/auth.betfair.service';
import { CurrencyService } from './services/currency.service ';
import { MarketCatalogService } from './services/market.catalog.service';
import { OrderService } from './services/order.service';
import { CacheInterceptor, CacheKey, CacheTTL } from '@nestjs/cache-manager';
import { CacheIfNotEmptyInterceptor } from 'src/common/cacheIfNotEmpty.inter';
import { GetSettledOrderDto } from './dto/getSettledOrderDto';
import { BetStatus } from 'src/models';

@ApiTags('Betfair')
@Controller('bf')

export class BetfairController {
  constructor(
    private authBetfairService: AuthBetfairService,
    private marketCatalogService: MarketCatalogService,
    private currencyService: CurrencyService,
     private orderService:OrderService 
  ) { }

 
  @Get('account/:username')
  async getAccount(@Param('username') username: string) {
    try {
      const response = await this.authBetfairService. getSessionKeyBfAccount(username)
      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'account not found', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('account-funds/quote')
  async getAccountFundsQuote() {
    try {
      const response = await this.orderService.getAccountFundsQuote()
      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'account fund  quote not found', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('account-funds/bf')
  async getAccountFundsBF() {
    try {
      const response = await this.orderService.getAccountFundsBF()
      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'account fund not found', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('market_status')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getMarkets(@Query() marketStatusFilter: MarketStatusFilter) {
    try {
      const idArray = marketStatusFilter.ids ? marketStatusFilter.ids.split(',').map((id) => id) : [];
      if (idArray.length === 0) {
        throw new NotFoundException('No valid IDs provided');
      }
      let markets = await this.marketCatalogService.getMarkets(idArray, marketStatusFilter?.local);
      markets = markets?.length == 1 ? markets[0] : markets
      if (!markets) {
        throw new NotFoundException(`Market with IDs not found`);
      }
      return new ApiResponseDto(ApiMessage.SUCCESS, markets);
    } catch (err) {
      return err.status == 404 ? new ApiResponseDto(ApiMessage.FAILURE, err.message) : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }



  @Get('token')
  @ApiQuery({ name: 'bf_username', required: false, description: 'Betfair username', type: Number })
  async getSessionToken(@Query('bf_username') bf_username: string) {
    try {
      const response = await this.authBetfairService.getSessionKey(bf_username);
      if (!response)
        return new ApiResponseDto(bf_username ? `WARNING; Can not login using bf_username ${bf_username}` : 'WARNING; Can not login  using bf_usernames', null);
      else
        return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('clear_token')
  async clearSessionToken(@Query('bf_username') bf_username: string) {
    try {
      if (!bf_username) {
        throw new NotFoundException('No valid bf_username provided');
      }
      const response = await this.authBetfairService.clearSessionToken(bf_username);
      if (!response)
        return new ApiResponseDto(`WARNING; bf_username ${bf_username} have not active token`, null);
      else
        return new ApiResponseDto(ApiMessage.SUCCESS, `Cleared token bf_username ${bf_username}`);
    } catch (err) {
      return err.status == 404 ? new ApiResponseDto(ApiMessage.FAILURE, err.message) : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('show_tokens')
  async showTokens() {
    try {
      const response = await this.authBetfairService.getAllBetfairToken();
      const emptyTockenBfIds = response.filter(bf => bf.token == null)
      const message = emptyTockenBfIds.length > 0 ? `WARNING; Can not login  using bf_usernames ${emptyTockenBfIds.join(", ")}`
        : ApiMessage.SUCCESS;
      return new ApiResponseDto(message, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('currencies')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getCurrencies() {
    try {
      const response = await this.currencyService.getCurrencies()

      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'Currency not supported', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }
 

  @Get('currency/:targetCurrency')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(900*1000)
  async getCurrency(@Param('targetCurrency') targetCurrency: string) {
    try {
      const response = await this.currencyService.getCurrencyRate(targetCurrency)

      return new ApiResponseDto(response ? ApiMessage.SUCCESS : 'Currency not supported', response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }



  @Get('event-type-markets/:eventTypeId')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getMarketByEventType(@Param('eventTypeId') eventTypeId: string) {
    try {
      const response = await this.marketCatalogService.getMarketByEventType(eventTypeId)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }




  @Get('match-odds-markets/:eventTypeId')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(100*1000)
  @ApiParam({ name: 'eventTypeId', required: true, description: 'The ID of the event type' })
  @ApiQuery({ name: 'maxResults', required: false, description: 'Maximum number of results to return', type: Number })
  async getMatchOddsMarketByEventType(@Param('eventTypeId') eventTypeId: string, @Query('maxResults', new DefaultValuePipe(10), ParseIntPipe) maxResults?: number) {
    try {
      const response = await this.marketCatalogService.getMatchOddsMarketByEventType(eventTypeId, maxResults)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }


  @Get('in-play-markets')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(60*1000)
  async getInPlay(@Query('eventTypeIds') eventTypeIds: string) {
    try {
      const  ids =eventTypeIds?.split(',') as unknown as number[];
      const response = await this.marketCatalogService.getInPlayMarkets(ids)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      console.log(err)
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }



  @Get('event-markets/:eventId')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getMarketByEvent(@Param('eventId') eventId: string) {
    try {
      const response = await this.marketCatalogService.getMarketsByEvent(eventId)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('event-type-events/:eventTypeId')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getEventByEventType(@Param('eventTypeId') eventTypeId: string) {
    try {
      const response = await this.marketCatalogService.getEventsByEventType(eventTypeId)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }


  @Get('sportsMatchOddsAndWinHighlights')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(30*1000)
  async getSportsMatchOddsAndWinHighlights(
    @Query() dto: GetSportsMatchOddsAndWinHighlightsQueryDto,
  ) {
    try {
      const response = await this.marketCatalogService.getHighLights(dto);
      return new ApiResponseDto(ApiMessage.SUCCESS, response.data);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }
  @Get('today-markets')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getTodayMarkets(
     @Query('eventTypeIds') eventTypeIds: string
  ) {
    try {
      const  ids =eventTypeIds?.split(',') as unknown as number[];
      const response = await this.marketCatalogService. getTmMarkets( 'today',ids);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('tomorrow-markets')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(300*1000)
  async getTomorrowMarkets( @Query('eventTypeIds') eventTypeIds: string) {
    try {
      const  ids =eventTypeIds?.split(',') as unknown as number[];
    const response = await this.marketCatalogService.getTmMarkets('tomorrow',ids);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('settled-order')
  @ApiQuery({ name: 'betIds', required: true, description: 'The id of the betIds' })
  @ApiQuery({ name: 'customerOrderRefs', required: true, description: 'Customer order refs' })
  @ApiQuery({ name: 'bf_username', required: true, description: 'Betfair account user name' })
  @ApiQuery({ 
    name: 'betStatus', 
    required: false, // Optional since it defaults to SETTLED
    enum: BetStatus, // Provide enum values in Swagger documentation
    description: 'The status of the bet (SETTLED, LAPSED, CANCELED, VOIDED)', 
  })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async getSettledOrder(@Query() query: GetSettledOrderDto) {
    try {
      const { betIds, customerOrderRefs, bf_username ,betStatus } = query;
      const ids = betIds ? betIds.split(',').map((id) => id) : [];
      const customerOrderRefsIds = customerOrderRefs ? customerOrderRefs.split(',').map((id) => id) : [];
      const response = await this.orderService.getSettledOrder(ids, customerOrderRefsIds, bf_username,betStatus);
      return response ? new ApiResponseDto(ApiMessage.SUCCESS, response): 
      new ApiResponseDto(` Betfair credential not found  for userneme :${bf_username}`, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }


  @Get('next-race/:eventTypeId')
  @UseInterceptors(CacheIfNotEmptyInterceptor, CacheInterceptor)
  @CacheTTL(180*1000)
  async getNextRace(
    @Param('eventTypeId') eventTypeId: number ) {
    try {
      const response = await this.marketCatalogService.getNextRace(Number(eventTypeId));
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('current-order/:user_id')
  async getlistCurrentOrders(
    @Query('marketIds') marketIds:string ,@Param('user_id') user_id:string)  {
    try {
      const  ids =marketIds?.split(',') as unknown as string[];
      const response = await this.orderService.getlistCurrentOrders(ids,user_id );
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }

  @Get('current-user-order/:user_id')
  @ApiQuery({ name: 'eventIds', required: false, description: 'Event IDs (optional) separated ,' })
  @ApiQuery({ name: 'marketIds', required: false, description: 'Market IDs (optional) separated ,' })
  @ApiQuery({ name: 'eventTypeIds', required: false, description: 'Event Type IDs (optional) separated ,' })
  async getlistCurrentOrderOfUser(@Param('user_id') user_id:string, @Query('eventIds') eventIds?:string,
   @Query('marketIds')  marketIds?:string, @Query('eventTypeIds')  eventTypeIds?:string  )  {
    try {
      if(marketIds=="undefined" || eventTypeIds=="undefined" || eventIds=="undefined") return []
      const  marketids =marketIds?.split(',');
      const  eventTypeids= eventTypeIds?.split(',');
      const eventids= eventIds?.split(',');
      const response = await this.orderService.getlistCurrentOrderOfUser(user_id,eventids, marketids,eventTypeids );
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }
  @Get('line-market')
  async getlineMarket(
    @Query('eventTypeIds') eventTypeIds: string)  {
    try {
      const  ids =eventTypeIds?.split(',') ;
      const response = await this.marketCatalogService.getLineMarket(ids)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }
}



  