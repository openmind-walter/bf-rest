import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
  ValidationPipe
} from '@nestjs/common';

import { parseISO } from 'date-fns';
import { ApiMessage, ApiResponseDto } from 'src/common';
import { GetMarketCatalogDto } from './dto/getMarketCatalog';
import { AuthBetfairService } from './services/auth.betfair.service';
import { MarketCatalogService } from './services/market-catalog.service';

@Controller('bf')
export class BetfairController {
  constructor(
    private authBetfairService: AuthBetfairService,
    private marketCatalogService: MarketCatalogService,
  ) {}

  @Get('market_status')
  async getMarkets(@Query('ids') ids: string) {
    try {
      const idArray = ids ? ids.split(',').map((id) => id) : [];
      if (idArray.length === 0) {
        throw new NotFoundException('No valid IDs provided');
      }
      const items = await this.marketCatalogService.getMarkets(idArray);
      if (!items) {
        throw new NotFoundException(`Market with IDs not found`);
      }
      return new ApiResponseDto(ApiMessage.SUCCESS, items);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }

  @Get('token')
  async getSessionToken() {
    try {
      const response = await this.authBetfairService.getSessionKey();
      return new ApiResponseDto(ApiMessage.SUCCESS, { token: response });
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }

  @Post('marketCatalog')
  async getMarketCatalogList(@Body(ValidationPipe) dto: GetMarketCatalogDto) {
    try {
      const response = await this.marketCatalogService.listMarketCatalog(dto);
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }

  @Get('getSportsMatchOddsAndWinHighlights')
  async getSportsMatchOddsAndWinHighlights(
    @Query('marketStartTime') marketStartTime?: string,
    @Query('maxResults') maxResults?: string,
  ) {
    try {
      const response =
        await this.marketCatalogService.getSportsMatchOddsAndWinHighlights(
          maxResults ? parseInt(maxResults) : undefined,
          marketStartTime ? parseISO(marketStartTime) : undefined,
        );
      return new ApiResponseDto(ApiMessage.SUCCESS, response);
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, err?.message);
    }
  }


}
