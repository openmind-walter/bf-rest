import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  NotFoundException,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common'

import { ApiBody, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger'
import { ApiMessage, ApiResponseDto } from 'src/common'
import { GetSportsMatchOddsAndWinHighlightsQueryDto } from './dto/getMarkets'
import { MarketStatusFilter } from './dto/marketStatusFilter'
import { AuthBetfairService } from './services/auth.betfair.service'
import { CurrencyService } from './services/currency.service '
import { MarketCatalogService } from './services/market.catalog.service'
import { OrderService } from './services/order.service'
import { GetSettledOrderDto } from './dto/getSettledOrderDto'
import { BetStatus } from 'src/models'
import { Localefilter } from './dto/localetFilter'
import { ReplaceOrderDto } from './dto/replaceOrder'
import { MarketEventService } from './services/marketevent.service'
import { PendingBet } from 'src/models/pending_bet'


@ApiTags('Betfair')
@Controller('bf')
export class BetfairController {
  constructor(
    private authBetfairService: AuthBetfairService,
    private marketCatalogService: MarketCatalogService,
    private currencyService: CurrencyService,
    private orderService: OrderService,
    private marketEventService: MarketEventService
  ) { }

  @Get('token')
  @ApiQuery({
    name: 'bf_username',
    required: false,
    description: 'Betfair username',
    type: Number,
  })
  async getSessionToken(@Query('bf_username') bf_username: string) {
    try {
      const response = await this.authBetfairService.getSessionKey(bf_username)
      if (!response)
        return new ApiResponseDto(
          bf_username
            ? `WARNING; Can not login using bf_username ${bf_username}`
            : 'WARNING; Can not login  using bf_usernames',
          null
        )
      else return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('clear_token')
  async clearSessionToken(@Query('bf_username') bf_username: string) {
    try {
      if (!bf_username) {
        throw new NotFoundException('No valid bf_username provided')
      }
      const response =
        await this.authBetfairService.clearSessionToken(bf_username)
      if (!response)
        return new ApiResponseDto(
          `WARNING; bf_username ${bf_username} have not active token`,
          null
        )
      else
        return new ApiResponseDto(
          ApiMessage.SUCCESS,
          `Cleared token bf_username ${bf_username}`
        )
    } catch (err) {
      return err.status == 404
        ? new ApiResponseDto(ApiMessage.FAILURE, err.message)
        : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('account/:username')
  async getAccount(@Param('username') username: string) {
    try {
      const response =
        await this.authBetfairService.getSessionKeyBfAccount(username)
      return new ApiResponseDto(
        response ? ApiMessage.SUCCESS : 'account not found',
        response
      )
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('show_tokens')
  async showTokens() {
    try {
      const response = await this.authBetfairService.getAllBetfairToken()
      const emptyTockenBfIds = response.filter((bf) => bf.token == null)
      const message =
        emptyTockenBfIds.length > 0
          ? `WARNING; Can not login  using bf_usernames ${emptyTockenBfIds.join(', ')}`
          : ApiMessage.SUCCESS
      return new ApiResponseDto(message, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('currencies')
  async getCurrencies() {
    try {
      const response = await this.currencyService.getCurrencies()

      return new ApiResponseDto(
        response ? ApiMessage.SUCCESS : 'Currency not supported',
        response
      )
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('currency/:targetCurrency')
  async getCurrency(@Param('targetCurrency') targetCurrency: string) {
    try {
      const response =
        await this.currencyService.getCurrencyRate(targetCurrency)

      return new ApiResponseDto(
        response ? ApiMessage.SUCCESS : 'Currency not supported',
        response
      )
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }


  @Get('market_status')
  async getMarkets(@Query() marketStatusFilter: MarketStatusFilter) {
    try {
      const idArray = marketStatusFilter.ids
        ? marketStatusFilter.ids.split(',').map((id) => id)
        : []
      if (idArray.length === 0) {
        throw new NotFoundException('No valid IDs provided')
      }
      let repoponse = await this.marketCatalogService.getMarkets(
        idArray,
        marketStatusFilter?.local
      )
      const markets = repoponse?.length == 1 ? repoponse[0] : repoponse
      return new ApiResponseDto(ApiMessage.SUCCESS, markets)
    } catch (err) {
      return err.status == 404
        ? new ApiResponseDto(ApiMessage.FAILURE, err.message)
        : new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('match-odds-markets/:eventTypeId')
  @ApiParam({
    name: 'eventTypeId',
    required: true,
    description: 'The ID of the event type',
  })
  @ApiQuery({
    name: 'maxResults',
    required: false,
    description: 'Maximum number of results to return',
    type: Number,
  })


  @ApiQuery({
    name: 'applyTurnInPlayEnabled',
    required: false,
    description: 'apply Turn in play enabled',
    type: Boolean,
  })

  @ApiQuery({
    name: 'marketStartTimeTo',
    required: false,
    description: ' UTC date string to filter markets ending before this time',
    type: String,
  })
  async getMatchOddsMarketByEventType(
    @Param('eventTypeId') eventTypeId: string,
    @Query('maxResults', new DefaultValuePipe(50), ParseIntPipe) maxResults?: number,
    @Query() locaFilter?: Localefilter,
    @Query('applyTurnInPlayEnabled') applyTurnInPlayEnabled: boolean = true,
    @Query('marketStartTimeTo') marketStartTimeTo?: string
  ) {
    try {
      const response =
        await this.marketCatalogService.getMatchOddsMarketByEventType(
          eventTypeId,
          maxResults,
          locaFilter?.locale,
          applyTurnInPlayEnabled,
          marketStartTimeTo
        )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('in-play-markets')
  @ApiQuery({
    name: 'maxResults',
    required: false,
    description: 'Maximum number of results to return',
    type: Number,
  })
  @ApiQuery({
    name: 'eventTypeIds',
    required: false,
    description: 'eventTypeIds',
    type: Number,
  })
  async getInPlay(@Query('eventTypeIds') eventTypeIds: string, @Query() locaFilter?: Localefilter,
    @Query('maxResults', new DefaultValuePipe(100), ParseIntPipe) maxResults?: number) {
    try {
      const ids = eventTypeIds?.split(',') as unknown as number[];

      const response = await this.marketCatalogService.getInPlayMarkets(ids, locaFilter?.locale, maxResults)
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      console.log(err)
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('event-markets/:eventId')
  @ApiQuery({
    name: 'maxResults',
    required: false,
    description: 'Maximum number of results to return',
    type: Number,
  })
  async getMarketByEvent(@Param('eventId') eventId: string, @Query() locaFilter?: Localefilter,
    @Query('maxResults', new DefaultValuePipe(100), ParseIntPipe) maxResults?: number) {
    try {
      const markets =
        await this.marketEventService.getEventMarket(eventId, locaFilter?.locale, true)
      const response = Array.isArray(markets) && markets?.length > 0 ? markets.slice(0, maxResults) : [];
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('event-type-events/:eventTypeId')
  async getEventByEventType(@Param('eventTypeId') eventTypeId: string) {
    try {
      const response = await this.marketCatalogService.getEventsByEventType(eventTypeId)
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    }
    catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }



  @Get('win-markets/:eventTypeId')
  async getWinMarketByEvntType(@Param('eventTypeId') eventTypeId: string) {
    try {
      const events =
        await this.marketCatalogService.getWinMarketsByEventType(eventTypeId);
      return new ApiResponseDto(ApiMessage.SUCCESS, events)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }



  @Get('sportsMatchOddsAndWinHighlights')
  @UsePipes(new ValidationPipe({ transform: true }))
  async getSportsMatchOddsAndWinHighlights(
    @Query() dto: GetSportsMatchOddsAndWinHighlightsQueryDto
  ) {
    try {
      const response = await this.marketCatalogService.getHighLights(dto)
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }
  @Get('today-markets')
  @ApiQuery({
    name: 'maxResults',
    required: false,
    description: 'Maximum number of results to return',
    type: Number,
  })
  @ApiQuery({
    name: 'eventTypeIds',
    required: false,
    description: 'eventTypeIds',
    type: Number,
  })
  async getTodayMarkets(@Query('eventTypeIds') eventTypeIds: string,
    @Query('maxResults', new DefaultValuePipe(100), ParseIntPipe) maxResults?: number,
    @Query() locaFilter?: Localefilter) {
    try {
      const ids = eventTypeIds?.split(',') as unknown as number[]
      const response = await this.marketCatalogService.getTmMarkets(
        'today',
        ids,
        locaFilter?.locale,
        maxResults
      )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('tomorrow-markets')
  @ApiQuery({
    name: 'maxResults',
    required: false,
    description: 'Maximum number of results to return',
    type: Number,
  })
  @ApiQuery({
    name: 'eventTypeIds',
    required: false,
    description: 'eventTypeIds',
    type: Number,
  })
  async getTomorrowMarkets(@Query('eventTypeIds') eventTypeIds: string, @Query() locaFilter?: Localefilter,
    @Query('maxResults', new DefaultValuePipe(100), ParseIntPipe) maxResults?: number) {
    try {
      const ids = eventTypeIds?.split(',') as unknown as number[]
      const response = await this.marketCatalogService.getTmMarkets(
        'tomorrow',
        ids,
        locaFilter?.locale,
        maxResults
      )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('next-race/:eventTypeId')
  async getNextRace(@Param('eventTypeId') eventTypeId: number, @Query() locaFilter?: Localefilter) {
    try {
      const response = await this.marketCatalogService.getNextRace(
        Number(eventTypeId),
        locaFilter?.locale
      )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('settled-order')
  @ApiQuery({
    name: 'betIds',
    required: true,
    description: 'The id of the betIds',
  })
  @ApiQuery({
    name: 'customerOrderRefs',
    required: true,
    description: 'Customer order refs',
  })
  @ApiQuery({
    name: 'bf_username',
    required: true,
    description: 'Betfair account user name',
  })
  @ApiQuery({
    name: 'betStatus',
    required: false, // Optional since it defaults to SETTLED
    enum: BetStatus, // Provide enum values in Swagger documentation
    description: 'The status of the bet (SETTLED, LAPSED, CANCELED, VOIDED)',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async getSettledOrder(@Query() query: GetSettledOrderDto) {
    try {
      const { betIds, customerOrderRefs, bf_username, betStatus } = query
      const ids = betIds ? betIds.split(',').map((id) => id) : []
      const customerOrderRefsIds = customerOrderRefs
        ? customerOrderRefs.split(',').map((id) => id)
        : []
      const response = await this.orderService.getSettledOrder(
        ids,
        customerOrderRefsIds,
        bf_username,
        betStatus
      )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)

    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('current-user-order/:user_id')
  @ApiQuery({
    name: 'eventIds',
    required: false,
    description: 'Event IDs (optional) separated ,',
  })
  @ApiQuery({
    name: 'marketIds',
    required: false,
    description: 'Market IDs (optional) separated ,',
  })
  @ApiQuery({
    name: 'eventTypeIds',
    required: false,
    description: 'Event Type IDs (optional) separated ,',
  })
  @ApiQuery({
    name: 'getFromSource',
    required: false,
    description: 'whether  to  get From source or  not',
  })

  async getlistCurrentOrderOfUser(
    @Param('user_id') user_id: string,
    @Query('eventIds') eventIds?: string,
    @Query('marketIds') marketIds?: string,
    @Query('eventTypeIds') eventTypeIds?: string,
    @Query() locaFilter?: Localefilter,
    @Query('getFromSource', new DefaultValuePipe(false), ParseBoolPipe) getFromSource?: boolean,
    @Query('id') id?: string
  ) {
    try {
      if (
        marketIds == 'undefined' ||
        eventTypeIds == 'undefined' ||
        eventIds == 'undefined'
      )
        return []
      const marketids = marketIds?.split(',')
      const eventTypeids = eventTypeIds?.split(',')
      const eventids = eventIds?.split(',')
      const response = await this.orderService.getListCurrentOrdersForUser(
        user_id,
        eventids,
        marketids,
        eventTypeids,
        locaFilter?.locale,
        getFromSource,
        id
      )
      return new ApiResponseDto(ApiMessage.SUCCESS, response)
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }
@Post('current-user-order-bet/:user_id')
@ApiParam({ name: 'user_id', required: true, description: 'User ID' })
@ApiBody({ type: PendingBet, description: 'Pending bet details' })
async getlistCurrentOrderOfUserByBet(
  @Param('user_id') user_id: string,
  @Body() bet: PendingBet,
  @Query() locaFilter: Localefilter,
) {
  try {
    const response = await this.orderService.getListCurrentOrdersForUser(
      user_id,
      undefined,
      undefined,
      undefined,
      locaFilter?.locale,
      undefined,
      undefined,
      bet,
    );
    return new ApiResponseDto(ApiMessage.SUCCESS, response);
  } catch (err) {
    return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
  }
}


  @Get('list-market-book')
  @ApiQuery({ name: 'marketIds', required: true, type: String, description: 'Comma-separated list of market IDs' })
  @ApiQuery({ name: 'bestPricesDepth', required: false, type: Number, description: 'Optional depth for best prices' })
  async getListOfMarketBook(
    @Query('marketIds') marketIds: string,
    @Query('bestPricesDepth') bestPricesDepth?: number
  ) {
    try {
      const ids = marketIds?.split(',') as unknown as string[];
      const response = await this.orderService.getListOfMarketBook(ids, bestPricesDepth);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }



  @Put('update-order')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async replaceOrder(@Body() body: ReplaceOrderDto) {
    try {
      const response = await this.orderService.replceOrder(body);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }

  }


  @Get('events')
  @ApiQuery({ name: 'ids', required: true, type: String, description: 'Comma-separated list of event IDs' })
  async getEvents(
    @Query('ids') eventIds?: string
  ) {
    try {
      const ids = eventIds?.split(',') as unknown as string[];
      const response = await this.marketCatalogService.getEventsByEventIds(ids);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong');
    }
  }






}
