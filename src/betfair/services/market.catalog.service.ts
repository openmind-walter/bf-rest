import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import {
  MarketCatalogue,
  MarketCatalogueCacheKey,
  MarketProjection,
  MarketSort,
  Operation
} from 'src/models';
import { CachedKeys, generatePacketID, getUkDate } from 'src/utlities';
import { GetMarketCatalogDto } from '../dto/getMarketCatalog';
import { AuthBetfairService } from './auth.betfair.service';
import { SportService } from './sport.service';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { GetSportsMatchOddsAndWinHighlightsQueryDto } from '../dto/getMarkets';
import { add, isBefore } from 'date-fns';
import { EventTypeMarketDto } from '../dto/eventTypeMarketDto';

const { exchangeUrl } = configuration.betfair;
@Injectable()
export class MarketCatalogService {
  constructor(
    private redisMultiService: RedisMultiService,
    private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService: AuthBetfairService,
  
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
  private async listMarketCatalog(dto: GetMarketCatalogDto, locale = configuration.betfair.defualtLocal) {
    try {

      const { filter, marketProjection, sort, maxResults } = dto;
      const filterValue = {
        ...filter,
        marketBettingTypes: filter.marketBettingTypes ?? ["ODDS", "ASIAN_HANDICAP_SINGLE_LINE", "LINE"],

      };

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

  async getEventsByEventType(eventTypeId: string) {
    try {
      const storedMcCatalogs = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(configuration.betfair.defualtLocal)
      );
      let marketCatalogs = []
      if (storedMcCatalogs) {
        marketCatalogs = JSON.parse(storedMcCatalogs);
        marketCatalogs = marketCatalogs.filter(m => eventTypeId == m.eventType.id

        );



        if (marketCatalogs?.length > 0) {

          const eventList = marketCatalogs.map(m => m.event)

          const events = [];
          const seenIds = new Set();

          eventList.forEach(obj => {
            if (!seenIds.has(obj.id)) {
              seenIds.add(obj.id);
              events.push(obj);
            }
          });
          return events
        }

      }

      else return []
    }
    catch (error) {

      this.logger.error(
        `get Market By Event Type : ${error}`,
        MarketCatalogService.name,
      );
    }
  }



  async getMarketByEvent(eventId: string) {
    try {
      const storedMcCatalogs = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(configuration.betfair.defualtLocal)
      );
      let marketCatalogs = []
      if (storedMcCatalogs) {
        marketCatalogs = JSON.parse(storedMcCatalogs);
        marketCatalogs = marketCatalogs.filter(m => eventId == m.event.id

        );
        return marketCatalogs?.length > 0 ? await this.addMarketchange(marketCatalogs) : [];
      }
      else return []
    }
    catch (error) {

      this.logger.error(
        `get Market By Event Type : ${error}`,
        MarketCatalogService.name,
      );
    }
  }



  async getMatchOddsMarketByEventType(eventTypeId, maxResults = 30) {

    try {
      const marketStored = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMatchOddsMarketsCacheKey(eventTypeId));

      if (marketStored) {
        const marketS = JSON.parse(marketStored)
        return await this.addMarketchange(marketS.slice(0, maxResults));

      }
      const eventTypeIds = [eventTypeId]
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance({ marketTypeCodes: ['MATCH_ODDS'], marketStartTime: { to: getUkDate(add(new Date(), { days: 3 })) }, eventTypeIds },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          100,
        );
      const response = await this.listMarketCatalog(getMarketCatalogDto, configuration.betfair.defualtLocal) as MarketCatalogue[];
      this.redisMultiService.set(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMatchOddsMarketsCacheKey(eventTypeId), 420, JSON.stringify(response));
      return response?.length ? await this.addMarketchange(response?.slice(0, maxResults)) : [];
    } catch (error) {

      this.logger.error(
        ` get match Odds market by event type : ${error}`,
        MarketCatalogService.name,
      );
    }
  }


  async getInPlayMarkets(eventTypeIdsParms?) {
    try {

      const eventTypeIds = eventTypeIdsParms?.length>0?eventTypeIdsParms:(await this.sportService.getCachedSportsID()).map(e => e.toString())
      if (!eventTypeIds?.length || eventTypeIds?.length == 0) return []
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance({ inPlayOnly: true, marketTypeCodes: ['MATCH_ODDS'], eventTypeIds },
          this.COMMON_PROJECTION, null,
          100,
        );

      let marketList = await this.listMarketCatalog(getMarketCatalogDto, configuration.betfair.defualtLocal) as MarketCatalogue[];
      if (marketList?.length > 0) {
        const inPlayMarkets = new EventTypeMarketDto()
        eventTypeIds.forEach(eventTypeId => {
          const markets = marketList.filter(p => p.eventType.id == eventTypeId);

          if (markets.length > 0)
            inPlayMarkets.add(eventTypeId + '_' + markets[0].eventType.name, markets)

        })
        return inPlayMarkets.getAll();
      }

      return {};
    } catch (error) {

      this.logger.error(
        ` get in play markets : ${error}`,
        MarketCatalogService.name,
      );
    }


  }




  async getMarketByEventType(eventTypeId: string) {
    try {
      const storedMcCatalogs = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(configuration.betfair.defualtLocal)
      );
      let marketCatalogs = []
      if (storedMcCatalogs) {
        marketCatalogs = JSON.parse(storedMcCatalogs);
        marketCatalogs = marketCatalogs.filter(m => eventTypeId == m.eventType.id

        );
        return marketCatalogs?.length > 0 ? await this.addMarketchange(marketCatalogs) : [];
      }
      else return []
    }
    catch (error) {

      this.logger.error(
        `get Market By Event Type : ${error}`,
        MarketCatalogService.name,
      );
    }
  }


  /**
    * Retrieves cached market catalogs from Redis.
    * @param local Locale for the request.
    * @returns A list of market catalogs.
    */
  async getSportsMatchOddsAndWinHighlights(marktsFilter: GetSportsMatchOddsAndWinHighlightsQueryDto) {
    const {
      maxResults = configuration.betfair.marketCatalogNumberMarketsPerRequest,
      local = configuration.betfair.defualtLocal,
      marketStartTimeTo
    } = marktsFilter;
    try {
      const cacheKey = new MarketCatalogueCacheKey(maxResults, local, marketStartTimeTo).getkey();
      const marketCatalogStored = null
      //  await this.redisMultiService.get(configuration.redis.client.clientFrontEnd, cacheKey);

      if (marketCatalogStored) {
        return await this.addMarketchange(JSON.parse(marketCatalogStored));
      }

      const storedMcCatalogs = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(configuration.betfair.defualtLocal)
      );

      let marketCatalogs;
      if (storedMcCatalogs !== null && storedMcCatalogs.trim() !== "") {
        marketCatalogs = JSON.parse(storedMcCatalogs);
        marketCatalogs = marketCatalogs.filter(p => p?.description?.marketType == "MATCH_ODDS")
        if (marketStartTimeTo) {
          marketCatalogs = marketCatalogs.filter((m: any) =>
            isBefore(new Date(m.marketStartTime), new Date(marketStartTimeTo)));
        }
        marketCatalogs = marketCatalogs.slice(0, maxResults);
        if (marketCatalogs.length == 0) {
          return marketCatalogs
        }

        await this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          cacheKey,
          configuration.betfair.marketCatalogueTtl,
          JSON.stringify(marketCatalogs)
        );
        return await this.addMarketchange(marketCatalogs);
      }
    } catch (error) {
      this.logger.error(
        `Error get Sports Match Odds And Win Highlights : ${error}`,
        MarketCatalogService.name,
      );
      throw new InternalServerErrorException(error.message);
    }
  }


  async addMarketchange(marketCatalogs) {
    return marketCatalogs;
  }


  /**
   * Retrieves the market catalogue for specific market IDs.
   * @param marketIds The IDs of the market.
   * @returns The market catalogue for the specified market IDs.
   */
  private async getCacheMarketcatalogs(local = configuration.betfair.defualtLocal) {
    try {
      const data = await this.redisMultiService.get(configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(local))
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
  async getMarkets(marketIds: string[], local?) {
    try {
      let marketCatalogs = await this.getCacheMarketcatalogs(local);
      if (marketCatalogs.length > 0 && marketCatalogs?.filter(p => marketIds.includes(p.marketId)).length == marketIds.length) {
        marketCatalogs = marketCatalogs?.filter(p => marketIds.includes(p.marketId));
        return await this.addMarketchange(marketCatalogs)
      }
      else {
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            { marketIds: marketIds },
            this.COMMON_PROJECTION,
            MarketSort.FIRST_TO_START,
            marketIds.length,
          );
        const data = await this.listMarketCatalog(getMarketCatalogDto, local);
      

        return data;
      }
    } catch (error) {
      this.logger.error(`Error get  Markets : ${error}`, MarketCatalogService.name);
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
    local = configuration.betfair.defualtLocal,
    eventTypeIdsParms?,
    marketStartTimeTo?
  ) {
    try {
      const eventTypeIds = eventTypeIdsParms.length ? eventTypeIdsParms : await this.sportService.getCachedSportsID();
      const now = new Date();
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          marketStartTimeTo ? { marketStartTime: { to: getUkDate(new Date(marketStartTimeTo)) }, eventTypeIds } : { marketStartTime: { to: getUkDate(add(now, { days: 3 })) }, eventTypeIds },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          maxResults,
        );
      return await this.listMarketCatalog(getMarketCatalogDto, local) as MarketCatalogue[];
    } catch (error) {
      this.logger.error(
        `Error get market  update : ${error}`,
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
  async getMarketsByEvent(eventId: string, local = configuration.betfair.defualtLocal) {
    try {
      let eventMarketStored = null
      await this.redisMultiService.get(configuration.redis.client.clientFrontEnd,
        CachedKeys.getEventMarketsCacheKey(eventId + local))
      if (eventMarketStored) {
        return await this.addMarketchange(JSON.parse(eventMarketStored));
      }
      else {
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            { eventIds: [eventId] },
            this.COMMON_PROJECTION,
            MarketSort.FIRST_TO_START
          );
        const data = await this.listMarketCatalog(getMarketCatalogDto, local);
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd,
          CachedKeys.getEventMarketsCacheKey(eventId), 180, JSON.stringify(data))
        return await this.addMarketchange(data);
      }
    } catch (error) {
      this.logger.error(`Error get  Markets : ${error}`, MarketCatalogService.name);
    }
  }

  async getHighLights(dto: GetSportsMatchOddsAndWinHighlightsQueryDto) {
    // Get the current date and time and ddd 7 days to the current date
    const now = new Date();
    now.setDate(now.getDate() + 7);
    const defaultMarketTimeTo = now.toISOString();

    const cachedSportsIds = await this.sportService.getCachedSportsID();
    const sportIdsFromRequest = dto.sportsId.split(',') as unknown as number[];
    const sportsIds = cachedSportsIds.filter((sportsId) =>
      sportIdsFromRequest.includes(sportsId),
    );
    const marketStartTimeTo = dto.marketStartTimeTo ?? defaultMarketTimeTo;
    return await this.bettingApi(Operation.LIST_MARKET_CATALOGUE, {
      filter: {
        eventTypeIds: sportsIds,
        marketTypeCodes: ['MATCH_ODDS', 'WIN'], // We use MATCH_ODDS for soccer, cricket, & tennis and WIN for horse and greyhound racing
        marketStartTime: {
          to: marketStartTimeTo,
        },
      },
      marketProjection: [
        MarketProjection.EVENT,
        MarketProjection.COMPETITION,
        MarketProjection.EVENT_TYPE,
        MarketProjection.MARKET_START_TIME,
        MarketProjection.RUNNER_DESCRIPTION,
        // MarketProjection.RUNNER_METADATA,
        // MarketProjection.MARKET_DESCRIPTION,
      ],
      sort: 'FIRST_TO_START',
      maxResults: dto.maxResults,
      locale: dto.local,
    });
  }

  async getTodayTommrowMarkets(
    // page , count,
    date:'tomorrow' | 'today',eventTypeIdsParms?) {
    try {     
      // Get the event type IDs from cached sports
      const eventTypeIds = eventTypeIdsParms?.length>0?eventTypeIdsParms: (await this.sportService.getCachedSportsID()).map(e => e.toString());
      if (!eventTypeIds?.length) return [];
  
      // Get stored market catalogs from Redis
      const storedMcCatalogs = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketCatalogueCacheKey(configuration.betfair.defualtLocal)
      );
  
      if (!storedMcCatalogs) return [];
      let marketCatalogs = JSON.parse(storedMcCatalogs);
  
      // Define date range for filtering
      let startDate, endDate;
      const currentDate = new Date();
  
      if (date === 'today') {
        startDate = new Date(currentDate.setUTCHours(0, 0, 0, 0));
        endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 1);
      } else if (date === 'tomorrow') {
        startDate = new Date(currentDate.setUTCHours(0, 0, 0, 0));
        startDate.setUTCDate(startDate.getUTCDate() + 1);
        endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 1);
      } else {
        return [];
      }
  
      // Filter and sort market catalogs
      marketCatalogs = marketCatalogs.filter(mc => {
        const marketStartTime = new Date(mc.marketStartTime);
        return marketStartTime >= startDate && marketStartTime < endDate && mc?.description?.marketType== "MATCH_ODDS";
      }).sort((a, b) => new Date(b.marketStartTime).getTime() - new Date(a.marketStartTime).getTime());
  
      // Implement pagination
      // const offset = (page - 1) * count;
      // const totalItems = marketCatalogs.length;
      // const totalPages = Math.ceil(totalItems / count);
      // const paginatedMarketCatalogs = marketCatalogs.slice(offset, offset + count);
  
      const eventTypeMarkets = new EventTypeMarketDto();
      eventTypeIds.forEach(eventTypeId => {
        // const markets = paginatedMarketCatalogs.filter(p => p.eventType.id === eventTypeId);
        const markets = marketCatalogs.filter(p => p.eventType.id === eventTypeId);
        console.log(marketCatalogs?.length)
        if (markets.length > 0) {
          eventTypeMarkets.add(`${eventTypeId}_${markets[0].eventType.name}`, markets);
        }
      });
  
      // return {
      //   previousPage: page > 1 ? page - 1 : null,
      //   nextPage: page < totalPages ? page + 1 : null,
      //   total: totalItems,
      //   totalPages: totalPages,
      //   items: eventTypeMarkets.getAll()
      // };
    return  eventTypeMarkets.getAll();
    } catch (error) {
      this.logger.error(`getTodayTomorrowMarkets: ${error}`, MarketCatalogService.name);
      return [];
    }
  }

  async getTmMarkets(date,eventTypeIdsParms?) {
    try {
      let startDate, endDate;
      const currentDate = new Date();
  
      if (date === 'today') {
        startDate = new Date(currentDate.setUTCHours(0, 0, 0, 0));
        endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 1);
      } else if (date === 'tomorrow') {
        startDate = new Date(currentDate.setUTCHours(0, 0, 0, 0));
        startDate.setUTCDate(startDate.getUTCDate() + 1);
        endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 1);
      } else {
        return [];
      }
      const eventTypeIds = eventTypeIdsParms?.length>0?eventTypeIdsParms:(await this.sportService.getCachedSportsID()).map(e => e.toString())
      if (!eventTypeIds?.length || eventTypeIds?.length == 0) return []
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance({  marketStartTime: {from:  startDate, to: endDate}, marketTypeCodes: ['MATCH_ODDS'], eventTypeIds },
          this.COMMON_PROJECTION, null,
          100,
        );

      let marketList = await this.listMarketCatalog(getMarketCatalogDto, configuration.betfair.defualtLocal) as MarketCatalogue[];
  
       marketList = marketList ?.map(market => {
          return {...market, description:null}
        })
      if (marketList?.length > 0) {
        const inPlayMarkets = new EventTypeMarketDto()
        eventTypeIds.forEach(eventTypeId => {
          const markets = marketList.filter(p => p.eventType.id == eventTypeId);

          if (markets.length > 0)
            inPlayMarkets.add(eventTypeId + '_' + markets[0].eventType.name, markets)

        })
        return inPlayMarkets.getAll();
      }

      return {};
    } catch (error) {

      this.logger.error(
        ` get Today TomorrowMarkets: : ${error}`,
        MarketCatalogService.name,
      );
    }


  }

  async getNextRace(eventTypeId:number)
  {
    try{
    const response= await this.bettingApi(Operation.LIST_MARKET_CATALOGUE, {
        filter: {
          eventTypeIds: [eventTypeId],
          marketTypeCodes: ['WIN'], 
          marketStartTime: {
            from: getUkDate(new Date() ).toISOString(), 
            to: getUkDate(new Date(Date.now() + 24 * 60 * 60 * 1000)).toISOString() 
          },
        },
        marketProjection: [
          MarketProjection.EVENT,
          MarketProjection.EVENT_TYPE,
          MarketProjection.MARKET_START_TIME,
          MarketProjection.RUNNER_METADATA,
       
        ],
        sort: 'FIRST_TO_START',
        maxResults: 100,
    
      });

      const markets =response.data?.result?.length? response.data.result.map(market => ({
        id: market.marketId,
        eventId:market?.event?.id,
        name: market.marketName,
        countryCode: market.event.countryCode,
        raceVenue: market.event.venue,
        raceName: market.event.name,
        startTime: market.marketStartTime,
        numberOfActiveRunners: market.runners.length
      })):[];
     return markets 


    } catch (error) {
      this.logger.error(`get next race ${eventTypeId} : ${error}`, MarketCatalogService.name);
      return [];
    }
  }
  



 

  
}



