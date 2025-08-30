import { Inject, Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { CachedKeys, extractBfStreamStatusValues, getNavigationUrl, replaceMonthWithFullName, translateText } from 'src/utlities';
import { convertEventTypeToNavMenu, findEventsOfMarket, findEventTypesById, findGroupEventMarket, findTodayRaceFixture, fliterSports, getActiveMarketIds, getEventTypeType, getRaceGroup, getSockerFixturesList, GreyhoundRacingTodaysCardEventType, HorseRacingTodaysCardEventType, searchEventNav, searchEventParent, SoccerFixturesEventType, sortNavMenuByName, sortNavMenusByEvent } from 'src/utlities/navaigation';
import { AuthBetfairService } from './auth.betfair.service';
import { SportService } from './sport.service';
import { EventMarketDto, MarketEvent } from '../dto/eventMarket.dto';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { MarketCatalogService } from './market.catalog.service';
import { NavMenu } from 'src/models';
import { Mutex } from 'async-mutex';
import { ConfigService } from '@nestjs/config';
import { AxiosInstance } from 'axios';
import { MarketUpdate } from 'src/models/marketUpdate';


@Injectable()
export class NavigationService {
  private ongoingRequests: Map<string, Promise<any>> = new Map();
  private mutex = new Mutex();

  constructor(
    private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService: AuthBetfairService,
    private redisMultiService: RedisMultiService,
    private configService: ConfigService,
    @Inject('AXIOS_POOL_INSTANCE') private readonly axiosInstance: AxiosInstance,
  ) { }

  async getFilterdRootMenu(locale = configuration.betfair.defualtLocal) {
    if (this.ongoingRequests.has(locale)) {
      return this.ongoingRequests.get(locale);
    }
    const requestPromise = this.mutex.runExclusive(async () => {
      try {
        const sportsIds = await this.sportService.getCachedSportsID();
        if (!sportsIds?.length) return [];
        const cacheKey = CachedKeys.getBetfairNavigationCacheKey(locale);
        const cachedData = await this.redisMultiService.get(
          configuration.redis.client.clientFrontEnd,
          cacheKey
        );

        if (cachedData) {
          const rootMenu = JSON.parse(cachedData);
          // this.redisMultiService.checkCacheUpdate(
          //   cacheKey,
          //   async () => await this.getNavigationMenu(locale),
          //   1200,
          //   configuration.betfair.naviagtionTtl
          // );
          return findEventTypesById(rootMenu, sportsIds);
        }

        const freshData = await this.getNavigationMenu(locale);
        if (!freshData) return [];
        return findEventTypesById(freshData, sportsIds);
      } catch (error) {
        this.logger.error(
          `Error in getFilterdRootMenu(${locale}): ${error.message}`,
          NavigationService.name
        );
        return [];
      } finally {
        this.ongoingRequests.delete(locale);
      }
    });

    this.ongoingRequests.set(locale, requestPromise);
    return requestPromise;
  }




  private async getNavigationMenu(locale: string) {
    try {

      const response = await this.authBetfairService.getBetfairAuthRedisToken();
      if (!response) {
        {
          this.logger.error(
            `Failed to retrieve Betfair API token. Betting API request cannot be made.`,
            NavigationService.name,
          );
          return null
        }
      }
      const { token, app_key } = response
      const node = (await this.authBetfairService.makeRequest(
        getNavigationUrl(locale),
        "",
        token,
        app_key,
      ))?.data;
      if (node.id === 0 && node.name === 'ROOT' && node.type === 'GROUP' && node.children.every(child => typeof child === 'object')) {
        const cacheKey = CachedKeys.getBetfairNavigationCacheKey(locale);
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          cacheKey,
          configuration.betfair.naviagtionTtl,
          JSON.stringify(node)
        );
        return node;
      }
      else {

        this.logger.error(
          `Unable  to get navigation menu  from Betfair API`,
          NavigationService.name,
        );

        return Promise.reject()
      }
    } catch (err) {
      this.logger.error(
        `Error get   getNavigationMenu  : ${err}`,
        NavigationService.name,
      );

    }
  }

  /**
   * Fetches sport details by sport ID and converts it to navigation menu format.
   * @param {number | string} id - The ID of the sport to fetch details for.
   * @returns {Promise<NavMenu>} A promise that resolves to a NavMenu object containing the sport details.
   */
  async getSport(id, locale = configuration.betfair.defualtLocal) {
    try {
      // Use an arrow function to retain "this" context
      const getSportData = async () => {
        const eventTypes = await this.getFilterdRootMenu(locale);

        if (eventTypes) {
          if (id === "7" || id === "4339")
            return getRaceGroup(eventTypes, id);

          if (eventTypes.some(m => m.id == "1") && id === "2147483647")
            return await this.getSoccerFixtures(eventTypes, locale);

          if (eventTypes.some(m => m.id == "7") && id === "2147483666")
            return findTodayRaceFixture(eventTypes, "7");

          if (eventTypes.some(m => m.id == "4339") && id === "2147483999")
            return findTodayRaceFixture(eventTypes, "4339");

          const eventType = eventTypes.find(eventType => eventType.id?.toString() === id?.toString());
          return convertEventTypeToNavMenu(eventType, eventTypes);
        }
        return [];
      };

      if (id == "2147483666" || id == "2147483999")
        return await getSportData();
      // Use a sport-specific cache key (fix potential issue)
      const cacheKey = CachedKeys.getNav(id, locale);

      // Check cache
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        cacheKey
      );

      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          cacheKey,
          getSportData,
          30,
          id?.length < 3 ? configuration.betfair.eventGroupNavTtl : configuration.betfair.todayRaceNavTtl
        );
        return JSON.parse(cachedData);
      }


      // Fetch fresh data
      const sports = await getSportData();

      if (sports?.length > 0) {
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          cacheKey,
          configuration.betfair.sportsTtl,
          JSON.stringify(sports)
        );
      }

      return sports;

    } catch (error) {
      this.logger.error(
        `Error in navigation getSport: ${error.message}`,
        NavigationService.name
      );
    }
  }




  /**
   * Fetches group details by group ID and finds the event types grouped by the specified ID.
   * @param {number | string} id - The ID of the group to fetch details for.
   * @returns {Promise<any[]>} A promise that resolves to an array of event types grouped by the specified ID.
   */
  async getGroup(id, locale = configuration.betfair.defualtLocal) {
    try {
      // Use an arrow function to retain "this" context
      const getGroupData = async () => {
        const eventTypes = await this.getFilterdRootMenu(locale);

        if (eventTypes) {
          if (id?.length === 18) {
            const soccerGroupNav = await this.getSoccerFixtureBtId(eventTypes, id, locale);
            if (soccerGroupNav) {
              const unorderdedList = findGroupEventMarket(eventTypes, soccerGroupNav.name, false, false, false);
              const events = sortNavMenusByEvent(unorderdedList)
              return events.map(event => {
                const parents = event?.parents?.map(node => {
                  const name = node.name.includes("Fixtures")
                    ? translateText(replaceMonthWithFullName(node.name), locale)
                    : node.name;
                  return { ...node, name };
                });
                return { ...event, parents };
              });
            }
          }
          return findGroupEventMarket(eventTypes, id, false);
        }

        return [];
      };

      // Use a sport-specific cache key
      const cacheKey = CachedKeys.getNav(id, locale);

      // Check cache
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        cacheKey
      );

      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          cacheKey,
          getGroupData,
          120,
          configuration.betfair.eventGroupNavTtl
        );
        return JSON.parse(cachedData);
      }

      // Fetch fresh data
      const navMenus = await getGroupData();

      if (navMenus?.length > 0) {
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          cacheKey,
          configuration.betfair.navTtl,
          JSON.stringify(navMenus)
        );
      }

      return navMenus;

    } catch (error) {
      this.logger.error(
        `Error in navigation getGroup: ${error.message}`,
        NavigationService.name
      );
      return null;
    }
  }



  /**
    * Fetches all sports and converts the event types to navigation menu format.
    * @returns {Promise<NavMenu[]>} A promise that resolves to an array of NavMenu objects containing the sport details.
    */
  async getSports(locale = configuration.betfair.defualtLocal) {
    try {
      // Use an arrow function to retain "this" context
      const getSportsData = async () => {
        let eventTypes = await this.getFilterdRootMenu(locale);

        if (!eventTypes || eventTypes.length === 0) {
          await this.getNavigationMenu(locale); // Ensure it's awaited
          eventTypes = await this.getFilterdRootMenu(locale);
        }

        if (eventTypes?.length > 0) {
          const activeMarketEvent = fliterSports(eventTypes);
          const navTypes = getEventTypeType(activeMarketEvent);

          if (navTypes.some(n => n.id === "1"))
            navTypes.push(SoccerFixturesEventType(locale));

          if (navTypes.some(n => n.id === "7"))
            navTypes.push(HorseRacingTodaysCardEventType(locale));

          if (navTypes.some(n => n.id === "4339"))
            navTypes.push(GreyhoundRacingTodaysCardEventType(locale));

          return sortNavMenuByName(navTypes, locale);
        }

        return [];
      };

      // Check cache
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getSports(locale)
      );

      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          CachedKeys.getSports(locale),
          getSportsData,
          900,
          configuration.betfair.sportsTtl,
        );
        return JSON.parse(cachedData);
      }

      // Fetch fresh data
      const sports = await getSportsData();

      if (sports?.length > 0) {
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          CachedKeys.getSports(locale),
          configuration.betfair.sportsTtl,
          JSON.stringify(sports)
        );
      }

      return sports;

    } catch (error) {
      this.logger.error(
        `Error in navigation getSports: ${error.message}`,
        NavigationService.name
      );
    }
  }



  async getEvent(id, locale = configuration.betfair.defualtLocal) {
    try {
      // Use an arrow function to retain "this" context
      const getEventData = async () => {
        const eventTypes = await this.getFilterdRootMenu(locale);
        return eventTypes ? findGroupEventMarket(eventTypes, id, true) : [];
      };

      // Use a sport-specific cache key
      const cacheKey = CachedKeys.getNav(id, locale);

      // Check cache
      const cachedData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        cacheKey
      );

      if (cachedData) {
        this.redisMultiService.checkCacheUpdate(
          cacheKey,
          getEventData,
          120,
          configuration.betfair.eventGroupNavTtl
        );
        return await this.filterOutClosedNavMarkets(JSON.parse(cachedData));
      }

      // Fetch fresh data
      const navMenus = await getEventData();

      if (navMenus?.length > 0) {
        this.redisMultiService.set(
          configuration.redis.client.clientFrontEnd,
          cacheKey,
          configuration.betfair.eventGroupNavTtl,
          JSON.stringify(navMenus)
        );
      }
      return await this.filterOutClosedNavMarkets(navMenus);

    } catch (error) {
      this.logger.error(
        `Error in navigation getEvent: ${error.message}`,
        NavigationService.name
      );
      return null;
    }
  }


  /**
 * Retrieves event and market details based on the given event ID.
 *
 * @param id - The ID of the event to retrieve details for.
 * @returns A promise that resolves to an EventMarketDto object containing event and market details, or null if not found.
 */

  async getEventMarket(eventNav, markets) {
    try {
      const eventTypes = await this.getFilterdRootMenu()
      if (eventTypes) {
        if (!eventNav) return null
        const { event, parent } = eventNav;
        if (markets) {
          let marketEvent = new MarketEvent()
          marketEvent.id = event.id;
          marketEvent.name = event.name
          marketEvent.countryCode = markets[0]?.event?.countryCode
          marketEvent.openDate = markets[0]?.event?.openDate
          marketEvent.timezone = markets[0]?.event?.timezone
          marketEvent.venue = markets[0]?.event?.venue ? markets[0]?.event?.venue : null
          return new EventMarketDto(marketEvent, parent, markets)
        }
        return null
      }


    } catch (error) {
      this.logger.error(
        `Error   navigation  getEventMarke ${error}`,
        NavigationService.name,
      );
    }

  }


  async getNavigationMarketids() {
    const eventTypes = await this.getFilterdRootMenu()
    return getActiveMarketIds(eventTypes)
  }


  async getEventsOfMarket(marketId, locale) {
    const eventTypes = await this.getFilterdRootMenu(locale)
    return findEventsOfMarket(eventTypes, marketId)
  }



  async search(marketCatalogService: MarketCatalogService, page, size, keyword: string, eventTypeIds?: string, locale = configuration.betfair.defualtLocal) {
    try {
      const sportTypeIds = eventTypeIds?.split(',');
      const events = await marketCatalogService.searchEvent(keyword.trim(), sportTypeIds?.map(p => Number(p)), locale)
      const eventTypes = await this.getFilterdRootMenu(locale)
      if (!eventTypes) return []
      const result = searchEventParent(eventTypes, events, sportTypeIds);
      const offset = (page - 1) * size;
      const totalItems = result.length;
      const totalPages = Math.ceil(totalItems / size);
      const paginatedMarketCatalogs = result.slice(offset, offset + size);
      return {
        previousPage: page > 1 ? page - 1 : null,
        nextPage: page < totalPages ? page + 1 : null,
        totalElements: totalItems,
        totalPages: totalPages,
        keyword,
        content: paginatedMarketCatalogs
      };
    } catch (error) {
      this.logger.error(
        `Error   navigation   search ${error}`,
        NavigationService.name,
      );
    }
  }


  async updateSoccerFixtures(locale) {

    try {

      const eventTypes = await this.getFilterdRootMenu(locale)
      const soccerFixtures = getSockerFixturesList(eventTypes, "1", locale)
      if (soccerFixtures) await this.redisMultiService.set(configuration.redis.client.clientFrontEnd,
        CachedKeys.getSoccerFixture(locale),
        29900,
        JSON.stringify(soccerFixtures),
      );
    } catch (error) {
      this.logger.error(
        `Error   update Soccer Fixtures ${error}`,
        NavigationService.name,
      );
    }
  }


  async getSoccerFixtures(eventTypes, locale: string, transalate = true) {
    const soccerFixtures = getSockerFixturesList(eventTypes, "1", locale)
    if (!transalate) return soccerFixtures;
    return soccerFixtures.map(fixture => {
      const name = translateText(replaceMonthWithFullName(fixture.name), locale);
      return { ...fixture, name }
    })

  }


  private async getSoccerFixtureBtId(eventTypes, id, locale: string): Promise<NavMenu | null> {
    const soccerFixturesData = await this.getSoccerFixtures(eventTypes, locale, false)
    return soccerFixturesData?.find(m => m?.id == id)
  }



private async filterOutClosedNavMarkets(navMenus: NavMenu[]): Promise<NavMenu[]> {
  let markets = navMenus.filter(n => n.type === 'MARKET');
  if (markets?.length > 0) {
    const bfMarketIds = markets.map(m => m.id);
    const marketUpdates = await this.getMarketStream(bfMarketIds);

    const filteredMarkets = markets.filter(m => marketUpdates.some(mu => mu.id === m.id));

    // log removed market ids
    const removedMarkets = markets
      .map(m => m.id)
      .filter(id => !filteredMarkets.some(fm => fm.id === id));

    if (removedMarkets.length > 0) {
      console.log(`Filtered out closed market IDs:`, removedMarkets);
    }

    markets = filteredMarkets;
  } else {
    markets = [];
  }
  return [...navMenus.filter(n => n.type !== 'MARKET'), ...markets];
}



  private async getMarketStream(bfMarketIds: string[]) {
    try {
      const market_ids = bfMarketIds.map(m => `bf_${m}`).join(',');
      const body = {
        market_ids,
        return_snapshot: "Y",
        statuses: "2,3"
      }
      const url = `${this.configService.get('BF_FEED_URL')}/market/status`;
      const response = await this.axiosInstance.post(url, body);
      return (response.data?.snapshot ? extractBfStreamStatusValues(response.data?.snapshot) : []) as MarketUpdate[];

    } catch (error) {
      this.logger.error(
        `get market stream ${error}`,
        NavigationService.name,
      );
      return []
    }
  }

}