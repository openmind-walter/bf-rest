import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { subMinutes } from 'date-fns';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import {
  MarketCatalogue,
  MarketFilter,
  MarketProjection,
  MarketSort,
  Operation,
  isCacheable,
} from 'src/models';
import { RedisService } from 'src/redis/redis.service';
import { GetMarketCatalogDto } from '../dto/getMarketCatalog';
import { BetfairService } from './betfair.service';

@Injectable()
export class MarketCatalogService {
  constructor(
    private betfairService: BetfairService,
    private redisService: RedisService,
    private logger: LoggerService,
  ) {}

  COMMON_PROJECTION = [
    MarketProjection.RUNNER_METADATA,
    MarketProjection.EVENT,
    MarketProjection.COMPETITION,
    MarketProjection.EVENT_TYPE,
    MarketProjection.MARKET_START_TIME,
    MarketProjection.RUNNER_DESCRIPTION,
    MarketProjection.MARKET_DESCRIPTION
  ];

  /**
   * Retrieves the market catalog using the provided DTO parameters.
   *
   * @param dto The DTO containing the parameters for listing market catalog.
   * @returns The result of listing market catalog.
   */
   private async  listMarketCatalog(dto: GetMarketCatalogDto ,locale='en') {
    try {
      const { filter, marketProjection, sort, maxResults } = dto;
      const filterValue = {
        ...filter,
        marketBettingTypes: ['ODDS'],
        eventTypeIds:configuration.betfair.filterEventTypeIds,
      } as MarketFilter;



      // Retrieve market catalog from Betfair service
      const res = await this.betfairService.bettingApi(
        Operation.LIST_MARKET_CATALOGUE,
        {
          filter: filterValue,
          marketProjection,
          sort,
          maxResults,
          locale
        },
      );
      return res.data?.result;
    } catch (error) {
      this.logger.error(
        `Error get   list Market Catalog : ${error}`,
        BetfairService.name,
      );
      throw new InternalServerErrorException(error.message);
    }
  }

  async getSportsMatchOddsAndWinHighlights(
    maxResults = 100,
    marketStartTime?: Date,
    eventTypeId?:string
  ) {
    try {


      const startTime = marketStartTime
        ? marketStartTime
        : subMinutes(new Date(), 2);
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { marketStartTime: { from: startTime } },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          maxResults,
        );

        const { filter, marketProjection} = getMarketCatalogDto ;
        const filterValue = {
          ...filter,
          marketBettingTypes: ['ODDS'],
          eventTypeIds: eventTypeId?[eventTypeId]:configuration.betfair.filterEventTypeIds,
        } as MarketFilter;

        // Generate cache key
        const key = {
          filter: filterValue,
          marketProjection,
          operation: Operation.LIST_MARKET_CATALOGUE,
        };
        // Check if operation is cacheable and retrieve from cache if available
        if (isCacheable(Operation.LIST_MARKET_CATALOGUE) ) {
          const cached = await this.redisService.getBfMarket(key);
          if (cached) return cached;
        }

      return  [];
    } catch (error) {
      this.logger.error(
        `Error get Sports Match Odds And Win Highlights : ${error}`,
        BetfairService.name,
      );
      throw new InternalServerErrorException(error.message);
    }
  }




  /**
   * Retrieves the market catalogue for aspecific market IDs.
   *
   * @param marketIds The IDs of the market.
   * @param locale Optional. The locale of the market.
   * @returns The market catalogue for the specified market ID.
   */
  async getMarkets(marketIds: string[]) {
    try {
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { marketIds: marketIds },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          marketIds.length,
        );
      return await this.listMarketCatalog(getMarketCatalogDto);
    } catch (error) {
      this.logger.error(`Error get  Markets : ${error}`, BetfairService.name);
    }
  }

  async getMarketIds(maxResults?:number) {
    try {
      const startTime = new Date();
    const getMarketCatalogDto =
      GetMarketCatalogDto.getMarketCatalogDtoInstance(
        { marketStartTime: { from: startTime } },
        null,
        MarketSort.FIRST_TO_START,
        maxResults|| 100,
      );
     const response =await this.listMarketCatalog(getMarketCatalogDto);
         return response?.map(p => p.marketId as string);
    } catch (error) {
      this.logger.error(`Error get  Marketsids : ${error}`, BetfairService.name);
    }
  }





  async getMarketUpdate(
    maxResults = 100,
    local
  ) {
    try {
      const startTime = subMinutes(new Date(), 2);
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { marketStartTime: { from: startTime } },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          maxResults,
        );
      return await this.listMarketCatalog(getMarketCatalogDto, local) as MarketCatalogue [];
    } catch (error) {
      this.logger.error(
        `Error get Sports Match Odds And Win Highlights : ${error}`,
        BetfairService.name,
      );
      throw new InternalServerErrorException(error.message);
    }

  }




}
