import { Injectable, InternalServerErrorException } from '@nestjs/common'
import { LoggerService } from 'src/common'
import configuration from 'src/configuration'
import {
  MarketBettingType,
  MarketCatalogue,
  MarketProjection,
  MarketSort,
  Operation,
} from 'src/models'
import { CachedKeys, filterAndFormatMarkets, generatePacketID, getUTCDate, minusFivePercent, removeDecimalPart, sortMarkets } from 'src/utlities'
import { GetMarketCatalogDto } from '../dto/getMarketCatalog'
import { AuthBetfairService } from './auth.betfair.service'
import { SportService } from './sport.service'
import { RedisMultiService } from 'src/redis/redis.multi.service'
import { GetSportsMatchOddsAndWinHighlightsQueryDto } from '../dto/getMarkets'
import { add, addDays, addHours, startOfDay, subHours } from 'date-fns'
import { EventTypeMarketDto } from '../dto/eventTypeMarketDto'
import { MarketEvent } from '../dto/eventMarket.dto'
import { getParentIds } from 'src/utlities/navaigation'
import { NavigationService } from './navigation.service'
import Bottleneck from 'bottleneck'

const { exchangeUrl } = configuration.betfair
@Injectable()
export class MarketCatalogService {
  constructor(
    private redisMultiService: RedisMultiService,
    private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService: AuthBetfairService,
    private navigationService: NavigationService,
  ) { }

  COMMON_PROJECTION = [
    MarketProjection.RUNNER_METADATA,
    MarketProjection.EVENT,
    MarketProjection.COMPETITION,
    MarketProjection.EVENT_TYPE,
    MarketProjection.MARKET_START_TIME,
    MarketProjection.RUNNER_DESCRIPTION,
    MarketProjection.MARKET_DESCRIPTION,
  ]

  /**
   * Sends a request to the Betfair Betting API.
   * @param method The method to call in the API (e.g., 'listEventTypes', 'listMarketCatalogue').
   * @param params The parameters to include in the request body.
   * @param sessionKey The session key obtained from authentication.
   * @param appKey The application key obtained from configuration.
   * @returns A Promise that resolves with the response from the API.
   */
  private limiter = new Bottleneck({
    maxConcurrent: 10, // Max 10 parallel requests
    minTime: 200 // At least 200ms gap between requests (~5 requests/sec)
  });

  private async bettingApi(method: string, params: any) {
    return this.limiter.schedule(async () => {
      try {
        const response = await this.authBetfairService.getBetfairAuthRedisToken();
        if (!response) {
          this.logger.error(
            `Failed to retrieve Betfair API token. Betting API request cannot be made.`,
            MarketCatalogService.name
          );
          return null;
        }

        const def = {
          jsonrpc: '2.0',
          method: 'SportsAPING/v1.0/' + method,
          params: params,
          id: generatePacketID(),
        };
        const { token, app_key } = response;

        return await this.authBetfairService.makeRequest(
          exchangeUrl,
          JSON.stringify(def),
          token,
          app_key
        );
      } catch (err) {
        this.logger.error(
          `Error in bettingApi: ${err}`,
          MarketCatalogService.name
        );
        throw new InternalServerErrorException(err.message);
      }
    });
  }

  /**
   * Retrieves the sports match odds and win highlights.
   * @param maxResults Maximum number of results to retrieve.
   * @param local Locale for the request.
   * @param eventTypeId Optional. The ID of the event type to filter results.
   * @returns A list of market catalog entries.
   */
  private async listMarketCatalog(
    dto: GetMarketCatalogDto,
    locale = configuration.betfair.defualtLocal
  ): Promise<MarketCatalogue[]> {
    try {
      const { filter, marketProjection, sort, maxResults } = dto
      const filterValue = {
        ...filter,
        marketBettingTypes: filter.marketBettingTypes ?? [
          MarketBettingType.ODDS,
          MarketBettingType.ASIAN_HANDICAP_SINGLE_LINE,
          MarketBettingType.LINE,
          MarketBettingType.ASIAN_HANDICAP_DOUBLE_LINE,
        ],
      }

      // Retrieve market catalog from Betfair service
      const res = await this.bettingApi(Operation.LIST_MARKET_CATALOGUE, {
        filter: filterValue,
        marketProjection,
        sort,
        maxResults,
        locale,
      })
      return res ? res.data?.result : null
    } catch (error) {
      this.logger.error(
        `Error get   list Market Catalog : ${error}`,
        MarketCatalogService.name
      )
      throw new InternalServerErrorException(error.message)
    }
  }



  async getMatchOddsMarketByEventType(eventTypeId, marketMaxResults?: number, locale = configuration.betfair.defualtLocal, applyTurnInPlayEnabled = true, marketStartTimeTo?: string) {
    try {
      const { betfair } = configuration;
      const maxResults = marketMaxResults ? marketMaxResults : betfair.defaultMaxResults;
      const getOddmarkets = async () => {
        const eventTypeIds = [eventTypeId]
        const marketCatalogParams: any = {
          marketTypeCodes: ['MATCH_ODDS'],
          eventTypeIds,
          turnInPlayEnabled: applyTurnInPlayEnabled,
        };

        if (marketStartTimeTo) {
          marketCatalogParams.marketStartTime = { to: marketStartTimeTo };
        }
        const getMarketCatalogDto = GetMarketCatalogDto.getMarketCatalogDtoInstance(
          marketCatalogParams,
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          maxResults
        );

        const response = (await this.listMarketCatalog(
          getMarketCatalogDto,
          locale
        )) as MarketCatalogue[]
        return response?.length ? await this.getMarketCatalogueWithNavIds(response, locale) : []
      }
      if (!marketStartTimeTo) {
        const cachedData = await this.redisMultiService.get(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getMatchOddMarketsCacheKey(locale, eventTypeId, maxResults)
        )
        if (cachedData) {
          this.redisMultiService.checkCacheUpdate(
            CachedKeys.getMatchOddMarketsCacheKey(locale, eventTypeId, maxResults),
            getOddmarkets,
            40,
            configuration.betfair.MatchOddMarkeTtl
          )
          return JSON.parse(cachedData)
        }
      }

      const markets = await getOddmarkets()
      if (markets?.length > 0)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getMatchOddMarketsCacheKey(locale, eventTypeId, maxResults),
          configuration.betfair.MatchOddMarkeTtl,
          JSON.stringify(markets)
        )
      return markets
    } catch (error) {
      this.logger.error(
        ` get match Odds market by event type : ${error}`,
        MarketCatalogService.name
      )
    }
  }

  async getInPlayMarkets(eventTypeIdsParms, locale = configuration.betfair.defualtLocal, maxResults = 100) {
    try {
      const getInplaymarkets = async () => {
        const eventTypeIds =
          eventTypeIdsParms?.length > 0
            ? eventTypeIdsParms
            : (await this.sportService.getCachedSportsID()).map((e) =>
              e.toString()
            )
        if (!eventTypeIds?.length || eventTypeIds?.length == 0) return []
        const lookaheadMinutes = 15;
        const toDate = new Date(Date.now() + lookaheadMinutes * 60 * 1000);
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            {
              marketStartTime: {
                to: toDate.toISOString(),
              }, inPlayOnly: true, marketTypeCodes: ['MATCH_ODDS'], eventTypeIds, turnInPlayEnabled: true
            },
            this.COMMON_PROJECTION,
            null,
            maxResults
          )

        const marketList = (await this.listMarketCatalog(
          getMarketCatalogDto, locale
        )) as MarketCatalogue[]
        if (marketList?.length > 0) {
          const inPlayMarkets = new EventTypeMarketDto()
          await Promise.all(eventTypeIds.map(async (eventTypeId) => {
            let markets = marketList.filter(
              (p) => p.eventType.id == eventTypeId
            )

            markets = await this.getMarketCatalogueWithNavIds(markets, locale)
            if (markets.length > 0) {
              inPlayMarkets.add(
                eventTypeId + '_' + markets[0].eventType.name,
                markets
              )

            }

          }))

          return inPlayMarkets.getAll()
        }
        return null
      }
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getInPlayMarkets(locale, maxResults, eventTypeIdsParms?.join(','),)
      )
      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getInPlayMarkets(locale, maxResults, eventTypeIdsParms?.join(','),),
          getInplaymarkets,
          20,
          configuration.betfair.InPlayMarkeTtl
        )
        return JSON.parse(cachedData)
      }
      const markets = await getInplaymarkets()
      if (markets)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getInPlayMarkets(locale, maxResults, eventTypeIdsParms?.join(',')),
          configuration.betfair.InPlayMarkeTtl,
          JSON.stringify(markets)
        )

      return markets ?? null;
    } catch (error) {
      this.logger.error(
        ` get in play markets : ${error}`,
        MarketCatalogService.name
      )
    }
  }



  /**
   * Retrieves the market catalogue for aspecific market IDs.
   *
   * @param marketIds The IDs of the market.
   * @param locale Optional. The locale of the market.
   * @returns The market catalogue for the specified market ID.
   */
  async getMarkets(marketIds: string[], locale = configuration.betfair.defualtLocal) {
    try {
      if (!marketIds?.length) return [];

      const marketKeys = marketIds.map(id => CachedKeys.getMarket(locale, id));
      const cachedMarkets = await this.redisMultiService.mGet(
        configuration.redis.client.clientFrontEnd,
        marketKeys
      );

      const markets: MarketCatalogue[] = [];
      const missingMarketIds: string[] = [];

      for (let i = 0; i < cachedMarkets.length; i++) {
        const cache = cachedMarkets[i];
        if (cache) {
          try {
            markets.push(JSON.parse(cache));
          } catch {
            missingMarketIds.push(marketIds[i]);
          }
        } else {
          missingMarketIds.push(marketIds[i]);
        }
      }

      let freshMarkets: MarketCatalogue[] = [];

      if (missingMarketIds.length > 0) {
        const getMarketCatalogDto = GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { marketIds: missingMarketIds },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          missingMarketIds.length
        );

        freshMarkets = await this.listMarketCatalog(getMarketCatalogDto, locale);
        if (freshMarkets?.length) {
          freshMarkets = filterAndFormatMarkets(freshMarkets);

          const setOps = freshMarkets.map(market =>
            this.redisMultiService.set(
              configuration.redis.client.clientFrontEnd,
              CachedKeys.getMarket(locale, market.marketId),
              configuration.betfair.marketTtl,
              JSON.stringify(market)
            )
          );
          await Promise.allSettled(setOps);
          markets.push(...freshMarkets);
        }
      }

      if (!markets.length) return [];

      return await this.getMarketCatalogueWithNavIds(markets, locale);

    } catch (error) {
      this.logger.error(`Error getMarkets: ${error}`, MarketCatalogService.name);
      return [];
    }
  }


  /**
   * Retrieves the market catalogue for aspecific market IDs.
   *
   * @param marketIds The IDs of the market.
   * @param locale Optional. The locale of the market.
   * @returns The market catalogue for the specified market ID.
   */
  async getMarketsByEvent(
    eventId: string,
    local = configuration.betfair.defualtLocal
  ) {
    try {
      const getEventMarkets = async () => {
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            { eventIds: [removeDecimalPart(eventId)] },
            this.COMMON_PROJECTION,
            MarketSort.FIRST_TO_START
          )

        let markets = await this.listMarketCatalog(getMarketCatalogDto, local);
        if (!markets?.length) return []
        markets = sortMarkets(markets);
        markets = filterAndFormatMarkets(markets);
        return await this.getMarketCatalogueWithNavIds(markets, local);
      }
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getEventMarketsCacheKey(local, eventId)
      )
      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getEventMarketsCacheKey(local, eventId),
          getEventMarkets,
          20,
          configuration.betfair.eventMarketsTtl
        )
        return JSON.parse(cachedData)
      }
      const markets = await getEventMarkets()
      if (markets?.length > 0)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getEventMarketsCacheKey(local, eventId),
          configuration.betfair.eventMarketsTtl,
          JSON.stringify(markets)
        )
      return markets
    } catch (error) {
      this.logger.error(
        `Error get  Markets : ${error}`,
        MarketCatalogService.name
      )
    }
  }
  private filterOutTestMarket(markets?: MarketCatalogue[]) {
    return markets?.filter(market => !market?.event?.name?.toLowerCase()?.includes("test"));
  }

  async getHighLights(dto: GetSportsMatchOddsAndWinHighlightsQueryDto) {
    try {

      const cachedSportsIds = await this.sportService.getCachedSportsID();
      const sportIdsFromRequest = dto.sportsId.split(',').map(id => id.toLowerCase());
      const sportsIds = cachedSportsIds.filter((sportsId) =>
        sportIdsFromRequest.includes(sportsId.toString().toLowerCase())
      );
      const now = new Date()
      now.setDate(now.getDate() + (Number(process.env.MARKET_BUFFER_DAYS) || 7))
      const defaultMarketTimeTo = now.toISOString()
      const marketStartTimeTo = dto.marketStartTimeTo ?? defaultMarketTimeTo
      const { locale, maxResults } = dto;
      const getHighLightsData = async (maxResults: number, marketStartTimeTo, locale?) => {
        const eventTypeIds = sportsIds.filter(s => s != 4);
        const getCriketSport = sportsIds.find(s => s == 4)
        const markets = eventTypeIds?.length > 0 ? (await this.bettingApi(Operation.LIST_MARKET_CATALOGUE, {
          filter: {
            eventTypeIds,
            marketTypeCodes: ['MATCH_ODDS', 'WIN'], // We use MATCH_ODDS for soccer, cricket, & tennis and WIN for horse and greyhound racing
            marketStartTime: {
              to: marketStartTimeTo,
            },
            locale: locale || configuration.betfair.defualtLocal,
            turnInPlayEnabled: eventTypeIds.some(id => configuration.betfair.races.includes(id)) ? undefined : true
          },
          marketProjection: [
            MarketProjection.EVENT,
            MarketProjection.COMPETITION,
            MarketProjection.EVENT_TYPE,
            MarketProjection.MARKET_START_TIME,
            MarketProjection.RUNNER_DESCRIPTION,

          ],
          sort: 'FIRST_TO_START',
          maxResults: maxResults > 100 ? minusFivePercent(maxResults) : maxResults,
          locale,
        }))?.data : { result: null }
        markets.result = markets.result ? this.filterOutTestMarket(markets?.result) : []
        if (getCriketSport) {
          const cricketMarket = (await this.bettingApi(Operation.LIST_MARKET_CATALOGUE, {
            filter: {
              eventTypeIds: [4],
              marketTypeCodes: ['MATCH_ODDS'], // We use MATCH_ODDS for soccer, cricket, & tennis and WIN for horse and greyhound racing
              marketStartTime: {
                to: marketStartTimeTo,
              },
              locale: locale || configuration.betfair.defualtLocal
            },
            marketProjection: this.COMMON_PROJECTION,
            sort: 'FIRST_TO_START',
            maxResults: maxResults < 100 ? maxResults : 100,
            locale,
          }))?.data

          if (cricketMarket?.result) {
            markets.result = [...this.filterOutTestMarket(cricketMarket?.result), ...markets?.result ? markets?.result : []]

          }
        }
        return { ...markets, result: await this.getMarketCatalogueWithNavIds(markets.result, locale) };
      }
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getMarketHighLights(dto?.locale, sportsIds?.join(","), maxResults)
      )

      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getMarketHighLights(locale, sportsIds?.join(","), maxResults),
          async () => await getHighLightsData(maxResults, marketStartTimeTo, locale), 20, configuration.betfair.markethighLightsTtl
        )
        return JSON.parse(cachedData)
      }
      const markets = await getHighLightsData(maxResults, marketStartTimeTo, locale);
      if (markets?.result.length > 0)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getMarketHighLights(locale, sportsIds?.join(","), maxResults),
          configuration.betfair.markethighLightsTtl,
          JSON.stringify(markets)
        )

      return markets;
    } catch (error) {
      this.logger.error(
        ` get highlight : ${error}`,
        MarketCatalogService.name
      )
    }
  }



  async getTmMarkets(date: 'today' | 'tomorrow', eventTypeIdsParms: number[], locale = configuration.betfair.defualtLocal, maxResults = 100) {
    try {
      const getMarkets = async () => {
        let startDate, endDate
        const currentDate = getUTCDate(new Date())
        if (date === 'today') {
          startDate = currentDate
          endDate = addHours(addDays(startDate, 1), 2)
        } else if (date === 'tomorrow') {
          startDate = subHours(addDays(startOfDay(addHours(currentDate, 3)), 1), 3)
          endDate = addHours(addDays(startDate, 2), 3)
        } else {
          return []
        }
        let eventTypeIds = []
        if (eventTypeIdsParms?.length > 0) eventTypeIds = eventTypeIdsParms
        else
          eventTypeIds = (await this.sportService.getCachedSportsID()).map(
            (e) => e.toString()
          )
        if (!eventTypeIds?.length || eventTypeIds?.length == 0) return []
        const getMarketCatalogDto =
          GetMarketCatalogDto.getMarketCatalogDtoInstance(
            {
              marketStartTime: {
                from: startDate.toISOString(),
                to: endDate.toISOString(),
              },
              marketTypeCodes: ['MATCH_ODDS'],
              eventTypeIds,
              turnInPlayEnabled: true
            },
            this.COMMON_PROJECTION.filter(m => m != MarketProjection.MARKET_DESCRIPTION),
            null,
            maxResults
          )

        let marketList = (await this.listMarketCatalog(
          getMarketCatalogDto,
          locale
        )) as MarketCatalogue[]

        marketList = await this.getMarketCatalogueWithNavIds(marketList, locale)
        if (marketList?.length > 0) {
          const inMarkets = new EventTypeMarketDto()
          eventTypeIds.forEach((eventTypeId) => {
            const markets = marketList.filter(
              (p) => p.eventType.id == eventTypeId
            )

            if (markets.length > 0)
              inMarkets.add(
                eventTypeId + '_' + markets[0].eventType.name,
                markets
              )
          })

          return inMarkets.getAll()
        }
        return
      }
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getTodayTomorrowMarkets(locale, date, maxResults, eventTypeIdsParms?.join(','))
      )
      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getTodayTomorrowMarkets(
            locale,
            date,
            maxResults,
            eventTypeIdsParms?.join(',')
          ),
          getMarkets,
          date == 'today' ? 40 : 300,
          date == 'today'
            ? configuration.betfair.todayMarketsTtl
            : configuration.betfair.tomorrowMarketsTtl
        )
        return JSON.parse(cachedData)
      }
      const markets = await getMarkets()
      if (markets)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getTodayTomorrowMarkets(
            locale,
            date,
            maxResults,
            eventTypeIdsParms?.join(',')
          ),
          date == 'today'
            ? configuration.betfair.todayMarketsTtl
            : configuration.betfair.tomorrowMarketsTtl,
          JSON.stringify(markets)
        )

      return markets ? markets : {}
    } catch (error) {
      this.logger.error(
        ` get Today Tomorrow Markets: : ${error}`,
        MarketCatalogService.name
      )
    }
  }



  async getNextRace(eventTypeId: number, locale) {
    try {
      const getData = async () => {
        const startDate = getUTCDate(new Date(Date.now()))
        const endDate = addDays(startDate, 1)
        const response = await this.bettingApi(
          Operation.LIST_MARKET_CATALOGUE,
          {
            filter: {
              eventTypeIds: [eventTypeId],
              marketTypeCodes: ['WIN'],
              marketStartTime: {
                from: startDate,
                to: endDate,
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
            locale,
          }
        )
        const navs = await this.navigationService.getFilterdRootMenu(locale)
        const markets = response.data?.result?.length
          ? response.data.result.map((market) => ({
            id: market.marketId,
            eventId: market?.event?.id,
            name: market.marketName,
            countryCode: market.event.countryCode,
            raceVenue: market.event.venue,
            raceName: market.event.name,
            startTime: market.marketStartTime,
            numberOfActiveRunners: market.runners.length,
            navIds: navs ? [...getParentIds(navs, market.event, market.eventType.id), market?.marketId] : []
          }))
          : []
        return markets
      }
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getNextRace(locale, eventTypeId)
      )
      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getNextRace(locale, eventTypeId),
          getData,
          30,
          configuration.betfair.nextraceTtl
        )
        return JSON.parse(cachedData)
      }
      const markets = await getData()
      if (markets?.length > 0)
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getNextRace(locale, eventTypeId),
          configuration.betfair.nextraceTtl,
          JSON.stringify(markets)
        )

      return markets
    } catch (error) {
      this.logger.error(
        `get next race ${eventTypeId} : ${error}`,
        MarketCatalogService.name
      )
      return []
    }
  }

  async searchEvent(keyword: string, eventTypes?: number[], locale = configuration.betfair.defualtLocal): Promise<MarketEvent[]> {
    try {
      const sportsIds =
        eventTypes?.length == 0
          ? await this.sportService.getCachedSportsID()
          : eventTypes
      const now = new Date()
      now.setUTCDate(now.getUTCDate() + (Number(process.env.MARKET_BUFFER_DAYS) || 7))
      const defaultMarketTimeTo = now.toISOString()
      const params = {
        filter: {
          eventTypeIds: sportsIds,
          textQuery: `${keyword}`,
          marketStartTime: {
            to: defaultMarketTimeTo,
          }
        },
        locale
      }

      const response = await this.bettingApi(Operation.LIST_EVENTS, params)
      return response?.data?.result
        ? response?.data?.result.map((p) => p.event as MarketEvent)
        : null
    } catch (error) {
      this.logger.error(`search event : ${error}`, MarketCatalogService.name)
      return []
    }
  }

  async getLineMarket(eventTypeIdsParms?) {
    try {
      const eventTypeIds = eventTypeIdsParms?.length
        ? eventTypeIdsParms
        : await this.sportService.getCachedSportsID()
      const marketBettingTypes = [MarketBettingType.LINE]
      const getMarketCatalogDto =
        GetMarketCatalogDto.getMarketCatalogDtoInstance(
          {
            marketStartTime: { to: add(getUTCDate(new Date()), { days: 3 }) },
            eventTypeIds,
            marketBettingTypes,
          },
          this.COMMON_PROJECTION,
          MarketSort.FIRST_TO_START,
          100
        )
      return (await this.listMarketCatalog(
        getMarketCatalogDto,
        'en'
      )) as MarketCatalogue[]
    } catch (error) {
      this.logger.error(
        `Error get market  update : ${error}`,
        MarketCatalogService.name
      )
    }
  }
  async getMarketCatalogueWithNavIds(marketList: MarketCatalogue[], locale: string) {
    if (!marketList?.length) return [];

    try {
      const navs = await this.navigationService.getFilterdRootMenu(locale);
      if (!navs) return marketList;

      // Request-level cache (not global) - memory safe
      const parentIdCache = new Map<string, string[]>();

      // Process all markets concurrently
      const enrichedMarkets = await Promise.all(
        marketList.map(async (market) => {
          if (!market?.event?.id || !market?.marketId) return market;

          const cacheKey = `${market.event.id}_${market.eventType?.id ?? ''}`;

          if (!parentIdCache.has(cacheKey)) {
            const parentIds = getParentIds(navs, market.event, market?.eventType?.id);
            parentIdCache.set(cacheKey, parentIds);
          }

          return {
            ...market,
            navIds: [...parentIdCache.get(cacheKey), market.marketId]
          };
        })
      );

      return enrichedMarkets;
    } catch (error) {
      this.logger.error(
        `getMarketCatalogueWithNavIds error: ${error}`,
        MarketCatalogService.name
      );
      return marketList;
    }
  }


  // async getMarketCatalogueWithNavIds(marketList: MarketCatalogue[], locale) {
  //   if (!marketList?.length) return [];

  //   try {

  //     // Get navigation data once for all markets
  //     const navs = await this.navigationService.getFilterdRootMenu(locale);
  //     if (!navs) return marketList;

  //     // Use WeakMap instead of Map to avoid memory leaks
  //     const parentIdsCache = new WeakMap<object, string[]>();

  //     // Define batch size to reduce memory pressure
  //     const BATCH_SIZE = 50;
  //     const result: MarketCatalogue[] = [];

  //     for (let i = 0; i < marketList.length; i += BATCH_SIZE) {
  //       const batch = marketList.slice(i, i + BATCH_SIZE);

  //       const processedBatch = batch.map(market => {
  //         if (!market?.event?.id || !market?.marketId) return market;

  //         // Create a cache key object instead of a string
  //         const cacheKey = { id: market.event.id, eventType: market?.eventType?.id };

  //         // Check if we already calculated parent IDs for this combination
  //         let parentIds: string[];
  //         if (parentIdsCache.has(cacheKey)) {
  //           parentIds = parentIdsCache.get(cacheKey);
  //         } else {
  //           // Calculate parent IDs and store in cache
  //           parentIds = getParentIds(navs, market.event, market?.eventType?.id);
  //           parentIdsCache.set(cacheKey, parentIds);
  //         }

  //         return {
  //           ...market,
  //           navIds: [...parentIds, market.marketId]
  //         };
  //       });

  //       result.push(...processedBatch);
  //     }

  //     return result;
  //   } catch (error) {
  //     this.logger.error(
  //       `get MarketCatalogue with navIds : ${error}`,
  //       MarketCatalogService.name
  //     );
  //     return marketList;
  //   }
  // }

  /**
   * Retrieves a list of events for a specific event type from Betfair.
   * @param eventTypeId The ID of the event type.
   * @param locale Optional. The locale for the request.
   * @returns A list of events for the specified event type.
   */
  async listEventsByEventType(eventTypeId: string, locale = configuration.betfair.defualtLocal) {
    try {
      const params = {
        filter: {
          eventTypeIds: [eventTypeId],
        },
        locale,
      };

      const response = await this.bettingApi(Operation.LIST_EVENTS, params);
      return response?.data?.result
        ? response.data.result.map((event) => event.event)
        : [];
    } catch (error) {
      this.logger.error(
        `Error in listEventsByEventType: ${error}`,
        MarketCatalogService.name
      );
      throw new InternalServerErrorException(error.message);
    }
  }

  /**
   * Retrieves the top WIN market for each event from the events of a specific event type.
   * @param eventTypeId The ID of the event type.
   * @param locale Optional. The locale for the request.
   * @returns A list of top WIN markets for each event.
   */
  async getWinMarketsByEventType(eventTypeId: string, locale = configuration.betfair.defualtLocal) {
    try {
      const events = await this.listEventsByEventType(eventTypeId, locale);
      if (!events?.length) return [];

      const marketIds = [];
      for (const event of events) {
        const getMarketCatalogDto = GetMarketCatalogDto.getMarketCatalogDtoInstance(
          { eventIds: [event.id], marketTypeCodes: ['WIN'] },
          [

            MarketProjection.EVENT,
            MarketProjection.COMPETITION,
            MarketProjection.EVENT_TYPE,
            MarketProjection.MARKET_START_TIME,
            MarketProjection.RUNNER_DESCRIPTION,
          ],
          MarketSort.FIRST_TO_START,
          1
        );
        const markets = await this.listMarketCatalog(getMarketCatalogDto, locale);
        if (markets?.length) {
          marketIds.push(markets[0]);
        }
      }

      return marketIds;
    } catch (error) {
      this.logger.error(
        `Error in getTopWinMarketsByEventType: ${error}`,
        MarketCatalogService.name
      );
      throw new InternalServerErrorException(error.message);
    }
  }

  /**
   * Retrieves events from Betfair by event type ID.
   * @param eventTypeId The ID of the event type.
   * @param locale Optional. The locale for the request.
   * @returns A list of events for the specified event type.
   */
  async getEventsByEventType(eventTypeId: string, locale = configuration.betfair.defualtLocal): Promise<MarketEvent[]> {
    try {

      const now = new Date()
      now.setDate(now.getDate() + 1)
      const defaultMarketTimeTo = now.toISOString()

      const params = {
        filter: {
          eventTypeIds: [eventTypeId],
          to: defaultMarketTimeTo,
        },
        locale,
      };

      const response = await this.bettingApi(Operation.LIST_EVENTS, params);
      return response?.data?.result
        ? response.data.result.map((event) => event.event)
        : [];
    } catch (error) {
      this.logger.error(
        `Error in getEventsByEventType: ${error}`,
        MarketCatalogService.name
      );
    }
  }
  /**
   * Retrieves events from Betfair by their event IDs.
   * @param eventIds The IDs of the events to retrieve.
   * @param locale Optional. The locale for the request.
   * @returns A list of events for the specified event IDs.
   */
  async getEventsByEventIds(eventIds: string[], locale = configuration.betfair.defualtLocal): Promise<MarketEvent[]> {
    try {
      if (!eventIds?.length) return [];

      const params = {
        filter: {
          eventIds,
        },
        locale,
      };

      const response = await this.bettingApi(Operation.LIST_EVENTS, params);
      return response?.data?.result
        ? response.data.result.map((event) => event.event)
        : null;
    } catch (error) {
      this.logger.error(
        `Error in getEventsByEventIds: ${error}`,
        MarketCatalogService.name
      );
      return null;
    }
  }
}
