import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { subMinutes } from 'date-fns';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import {
  MarketCatalogue,
  MarketFilter,
  MarketProjection,
  MarketSort,
  Operation
} from 'src/models';
import { RedisService } from 'src/redis/redis.service';
import { CachedKeys, generatePacketID, getUkDateNow } from 'src/utlities';
import { GetMarketCatalogDto } from '../dto/getMarketCatalog';
import { AuthBetfairService } from './auth.betfair.service';
import { SportService } from './sport.service';
const { exchangeUrl } = configuration.betfair;
@Injectable()
export class MarketCatalogService {
  constructor(
    private redisService: RedisService,
    private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService: AuthBetfairService
  ) { }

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
   * Sends a request to the Betfair Betting API.
   * @param method The method to call in the API (e.g., 'listEventTypes', 'listMarketCatalogue').
   * @param params The parameters to include in the request body.
   * @param sessionKey The session key obtained from authentication.
   * @param appKey The application key obtained from configuration.
   * @returns A Promise that resolves with the response from the API.
   */
  async bettingApi(method: string, params: any) {
    try {

      const response = await this.authBetfairService.getBetfairAuthRedisToken();
      if (!response) {
        this.logger.error(
          `Error get  betting Api request  token  not provided`,
          MarketCatalogService.name,
        );
        return null
      }

      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + method,
        params: params,
        id: generatePacketID(),
      };
      const { token, app_key } = response
      return await this.authBetfairService.makeRequest(
        exchangeUrl,
        JSON.stringify(def),
        token,
        app_key,
      );
    } catch (err) {
      this.logger.error(
        `Error get   bettingApi : ${err}`,
        MarketCatalogService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }


  /**
  * Retrieves the sports match odds and win highlights.
  * @param maxResults Maximum number of results to retrieve.
  * @param local Locale for the request.
  * @param eventTypeId Optional. The ID of the event type to filter results.
  * @returns A list of market catalog entries.
  */
  private async listMarketCatalog(dto: GetMarketCatalogDto, locale = 'en') {
    try {
      const eventTypeIds = (await this.sportService.getSports())?.map(sport => sport.SPORT_ID?.toString())
      const { filter, marketProjection, sort, maxResults } = dto;
      const filterValue = {
        ...filter,
        marketBettingTypes: ['ODDS'],
        eventTypeIds
      } as MarketFilter;

      // Retrieve market catalog from Betfair service
      const res = await this.bettingApi(
        Operation.LIST_MARKET_CATALOGUE,
        {
          filter: filterValue,
          marketProjection,
          sort,
          maxResults,
          locale
        },
      );
      return res ? res.data?.result : null;
    } catch (error) {
      this.logger.error(
        `Error get   list Market Catalog : ${error}`,
        MarketCatalogService.name,
      );
      throw new InternalServerErrorException(error.message);
    }
  }
  /**
    * Retrieves cached market catalogs from Redis.
    * @param local Locale for the request.
    * @returns A list of market catalogs.
    */
  async getSportsMatchOddsAndWinHighlights(
    maxResults = configuration.betfair.marketCatalogNumberMarketsPerRequest,
    local = configuration.betfair.defualtLocal,
    eventTypeId?: string,
  ) {
    try {
      let marketCatalog = await this.getCacheMarketcatalogs(local);
      if (marketCatalog) {
        if (eventTypeId)
          marketCatalog = marketCatalog.filter(m => m.eventType.id === eventTypeId);
        const marketCatalogs = marketCatalog?.length ? marketCatalog.slice(-maxResults) : [];
        return marketCatalogs?.map(market => {
          delete market.description
          return market
        })
      } else {
        const response = await this.getMarketUpdate(maxResults, local)
        return response?.map(market => {
          delete market.description
          return market
        })
      }

    } catch (error) {
      this.logger.error(
        `Error get Sports Match Odds And Win Highlights : ${error}`,
        MarketCatalogService.name,
      );
      throw new InternalServerErrorException(error.message);
    }
  }
  /**
   * Retrieves the market catalogue for specific market IDs.
   * @param marketIds The IDs of the market.
   * @returns The market catalogue for the specified market IDs.
   */
  private async getCacheMarketcatalogs(local = configuration.betfair.defualtLocal) {
    try {
      const data = await this.redisService.get(CachedKeys.getMarketCatalogueCacheKey(local))
      return (data ? JSON.parse(data) : []) as MarketCatalogue[];
    } catch (error) {
      this.logger.error(
        `Error getCacheMarketcatalogs : ${error}`,
        MarketCatalogService.name,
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
      let marketCatalogs = await this.getCacheMarketcatalogs();
      if (marketCatalogs.length > 0 && marketCatalogs?.filter(p => marketIds.includes(p.marketId)).length > 0)
        {
         const  markets= marketCatalogs?.filter(p => marketIds.includes(p.marketId));
          return markets?.length==1 ?markets[0]: markets
        }
    
      else {
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            { marketIds: marketIds },
            this.COMMON_PROJECTION,
            MarketSort.FIRST_TO_START,
            marketIds.length,
          );
          const  markets=  await this.listMarketCatalog(getMarketCatalogDto);

        return markets?.length==1 ?markets[0]: markets
      }
    } catch (error) {
      this.logger.error(`Error get  Markets : ${error}`, MarketCatalogService.name);
    }
  }
  /**
   * Retrieves the market IDs.
   * @param maxResults Optional. Maximum number of results to retrieve.
   * @returns A list of market IDs.
   */
  async getMarketIds(maxResults?: number) {
    try {
      let marketCatalogs = await this.getCacheMarketcatalogs();
      marketCatalogs?.length ? marketCatalogs.slice(-maxResults) : [];
      if (marketCatalogs.length > 0)
        return marketCatalogs?.map(p => p.marketId as string);
      else {
        const startTime = getUkDateNow();
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            { marketStartTime: { from: startTime } },
            null,
            MarketSort.FIRST_TO_START,
            maxResults || 100,
          );
        const response = await this.listMarketCatalog(getMarketCatalogDto);
        return response?.map(p => p.marketId as string);
      }
    } catch (error) {
      this.logger.error(`Error get  Marketsids : ${error}`, MarketCatalogService.name);
    }
  }

  /**
 * Retrieves updated market catalog.
 * @param maxResults Maximum number of results to retrieve.
 * @param local Locale for the request.
 * @returns A list of updated market catalogs.
 */
  async getMarketUpdate(
    maxResults = configuration.betfair.marketCatalogNumberMarketsPerRequest,
    local = configuration.betfair.defualtLocal
  ) {

    try {
      const startTime = getUkDateNow();
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { marketStartTime: { from: startTime } },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          maxResults,
        );
      return await this.listMarketCatalog(getMarketCatalogDto, local) as MarketCatalogue[];
    } catch (error) {
      this.logger.error(
        `Error get Sports Match Odds And Win Highlights : ${error}`,
        MarketCatalogService.name,
      );
      throw new InternalServerErrorException(error.message);
    }

  }




}
