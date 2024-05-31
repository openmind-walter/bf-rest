import {
  Controller,
  Get,
  NotFoundException,
  Query
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { GetSportsMatchOddsAndWinHighlightsQueryDto } from './dto/getMarkets';
import { AuthBetfairService } from './services/auth.betfair.service';
import { MarketCatalogService } from './services/market.catalog.service';

@ApiTags('Betfair')
@Controller('bf')
export class BetfairController {
  constructor(
    private authBetfairService: AuthBetfairService,
    private marketCatalogService: MarketCatalogService,

  ) { }

  @Get('market_status')
  async getMarkets(@Query('ids') ids: string) {
    try {
      const idArray = ids ? ids.split(',').map((id) => id) : [];
      if (idArray.length === 0) {
        throw new NotFoundException('No valid IDs provided');
      }
        let markets = await this.marketCatalogService.getMarkets(idArray);
        markets = markets?.length==1?markets[0]: markets   
      if (! markets) {
        throw new NotFoundException(`Market with IDs not found`);
      }
      return new ApiResponseDto(ApiMessage.SUCCESS, markets);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }

  @Get('token')
  async getSessionToken(@Query('bf_username') bf_username: string) {
    try {
      const response = await this.authBetfairService.getSessionKey(bf_username);
      if (!response)
        return new ApiResponseDto(bf_username ? `WARNING; Can not login using bf_username ${bf_username}` : 'WARNING; Can not login  using bf_usernames', null);
      else
        return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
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
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }

  @Get('market_ids')
  async  getMarketIds(@Query('maxResults')  maxResults: string) {
    try {
      const nums=maxResults? parseInt(maxResults):null
      const response = await this.marketCatalogService.getMarketIds(nums);
        return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }


  }

  @Get('show_tokens')
  async showTokens() {
    try {
      const response = await this.authBetfairService.getAllBetfairToken();
      const emptyTockenBfIds = response.filter(bf => bf.token == null)
      const message = emptyTockenBfIds.length>0 ? `WARNING; Can not login  using bf_usernames ${emptyTockenBfIds.join(", ")}`
        : ApiMessage.SUCCESS;
      return new ApiResponseDto(message, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }


  @Get('sportsMatchOddsAndWinHighlights')
  async getSportsMatchOddsAndWinHighlights(
    @Query() dto: GetSportsMatchOddsAndWinHighlightsQueryDto,
  ) {
    try {
      const { maxResults, local ,eventTypeId } = dto;
      const response =
        await this.marketCatalogService.getSportsMatchOddsAndWinHighlights(
          maxResults ? maxResults : undefined,local,
          eventTypeId
        );
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }



}
