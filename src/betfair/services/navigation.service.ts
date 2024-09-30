import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { CachedKeys, getNavigationUrl, replaceMonthWithFullName } from 'src/utlities';
import { convertEventTypeToNavMenu, findEventsOfMarket, findEventTypesById, findGroupEventMarket, findTodayRaceFixture, fliterSports, getActiveMarketIds, getEventTypeType, getRaceGroup, getSockerFixturesList, GreyhoundRacingTodaysCardEventType, HorseRacingTodaysCardEventType, searchEventNav, searchEventParent, SoccerFixturesEventType, sortNavMenuByName } from 'src/utlities/navaigation';
import { AuthBetfairService } from './auth.betfair.service';
import { SportService } from './sport.service';
import { EventMarketDto, MarketEvent } from '../dto/eventMarket.dto';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { MarketCatalogService } from './market.catalog.service';
import { NavMenu } from 'src/models';


@Injectable()
export class NavigationService {
  constructor(private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService: AuthBetfairService,
    private redisMultiService: RedisMultiService,
    private marketCatlogService: MarketCatalogService
  ) { }


  /**
 * Retrieves the navigation menu from the Betfair API.
 * @returns A Promise that resolves with the navigation menu data.
 */
  async getFilterdRootMenu(domain_name?: string, locale = configuration.betfair.defualtLocal) {
    try {
      const sportsIds = domain_name ? await this.sportService.getSportOfDomainName(domain_name) : await this.sportService.getCachedSportsID();
      if (sportsIds?.length > 0) {
        const cachedData = await this.redisMultiService.get(configuration.redis.client.clientFrontEnd, CachedKeys.getBetfairNavigationCacheKey(locale))
        if (cachedData) {
          this.checkCacheUpdate(
            CachedKeys.getBetfairNavigationCacheKey(locale),
            async () => await this.getNavigationMenu(locale),
            120,
            configuration.betfair.naviagtionTtl
          )
          const rootMenu = JSON.parse(cachedData);
          return findEventTypesById(rootMenu, sportsIds)
        }



        const node = await this.getNavigationMenu(locale);
        if (node) {
          this.redisMultiService.set(configuration.redis.client.clientFrontEnd,
            CachedKeys.getBetfairNavigationCacheKey(locale),
            configuration.betfair.naviagtionTtl,
            JSON.stringify(node),
          );
          return findEventTypesById(node, sportsIds)
        }
      }
      return [];
    } catch (error) {
      this.logger.error(
        `Error   navigation  get Filterd Root Menu ${error}`,
        NavigationService.name,
      );
    }
  }


  async getNavigationMenu(locale: string) {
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
      const eventTypes = await this.getFilterdRootMenu(undefined, locale)

      if (eventTypes) {
        if (id == "7" || id == "4339")
          return getRaceGroup(eventTypes, id)
        if (eventTypes.find(m => m.id == "1") && id == "2147483647")
          return (await this.getSoccerFixtures(locale))?.map(fixture => {
            return { ...fixture, name: replaceMonthWithFullName(fixture.name) };
          });
        if (eventTypes.find(m => m.id == "7") && id == "2147483666") return findTodayRaceFixture(eventTypes, "7");
        if (eventTypes.find(m => m.id == "4339") && id == "2147483999") return findTodayRaceFixture(eventTypes, "4339");
        const eventType = eventTypes?.find(eventType => eventType.id?.toString() == id?.toString());

        return convertEventTypeToNavMenu(eventType, eventTypes)
      }
      return [];
    } catch (error) {
      this.logger.error(
        `Error   navigation getSport ${error}`,
        NavigationService.name,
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
      const eventTypes = await this.getFilterdRootMenu(undefined, locale)
      if (eventTypes) {

        if (id?.length == 18) {
          const soccerGroupNav = await this.getSoccerFixtureBtId(id, locale);
          if (soccerGroupNav) {

            return findGroupEventMarket(eventTypes, soccerGroupNav.name, false, false, false)
          }
        }
        return findGroupEventMarket(eventTypes, id, false)
      }
      else
        return [];
    } catch (error) {
      this.logger.error(
        `Error   navigation getGroup ${error}`,
        NavigationService.name,
      );
    }
  }


  /**
    * Fetches all sports and converts the event types to navigation menu format.
    * @returns {Promise<NavMenu[]>} A promise that resolves to an array of NavMenu objects containing the sport details.
    */
  async getSports(domain_name?: string, locale = configuration.betfair.defualtLocal) {
    try {
      let eventTypes = await this.getFilterdRootMenu(domain_name, locale);
      if (eventTypes?.length == 0) {
        this.getNavigationMenu(locale).then(async () => {
          eventTypes = await this.getFilterdRootMenu(domain_name, locale);
        })
      }
      if (eventTypes?.length > 0) {
        const activeMarketEvent = fliterSports(eventTypes)
        const navTypes = getEventTypeType(activeMarketEvent)
        if (navTypes.find(n => n.id == "1")) navTypes.push(SoccerFixturesEventType(locale))
        if (navTypes.find(n => n.id == "7")) navTypes.push(HorseRacingTodaysCardEventType(locale))
        if (navTypes.find(n => n.id == "4339")) navTypes.push(GreyhoundRacingTodaysCardEventType(locale))
        return sortNavMenuByName(navTypes, locale)


      }
      else
        return [];
    } catch (error) {
      this.logger.error(
        `Error   navigation getSports ${error}`,
        NavigationService.name,
      );
    }
  }


  async getEvent(id, locale = configuration.betfair.defualtLocal) {
    try {
      const eventTypes = await this.getFilterdRootMenu(undefined, locale)
      if (eventTypes)
        // return  searchEventNav( eventTypes ,id)
        return findGroupEventMarket(eventTypes, id, true)
    } catch (error) {
      this.logger.error(
        `Error   navigation getSports ${error}`,
        NavigationService.name,
      );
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
    const eventTypes = await this.getFilterdRootMenu(undefined, locale)
    return findEventsOfMarket(eventTypes, marketId)
  }



  async search(page, size, keyword: string, eventTypeIds?: string, locale = configuration.betfair.defualtLocal) {
    try {
      const sportTypeIds = eventTypeIds?.split(',');
      const events = await this.marketCatlogService.searchEvent(keyword.trim(), sportTypeIds?.map(p => Number(p)), locale)
      const eventTypes = await this.getFilterdRootMenu(undefined, locale)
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


  async getSoccerFixtures(locale: string) {
    const soccerFixturesData = await this.redisMultiService.get(configuration.redis.client.clientFrontEnd, CachedKeys.getSoccerFixture(locale));
    if (soccerFixturesData) {
      return JSON.parse(soccerFixturesData)
    }
    return []
  }


  private async getSoccerFixtureBtId(id, locale: string): Promise<NavMenu | null> {

    const soccerFixturesData = await this.getSoccerFixtures(locale)
    return soccerFixturesData?.find(m => m?.id == id)
  }


  navMutex = Promise.resolve()

  /**
   * Ensures cache is updated when necessary by checking the TTL (time to live) of a Redis key
   * and calling an external API (Betfair) if the TTL is below a certain threshold.
   *
   * @param {string} redisKey - The key used to store and retrieve data from Redis.
   * @param {() => Promise<any>} updateApi - A function that calls the Betfair API to fetch updated data.
   * @param {number} [ttlThreshold=30] - The TTL threshold (in seconds) below which the cache will be updated. Default is 30 seconds.
   * @param {number} [cacheTTL=360] - The new TTL (in seconds) for the Redis key when the cache is updated. Default is 360 seconds.
   *
   * @returns {Promise<void>} - No return value as the function is focused on updating the cache.
   */

  async checkCacheUpdate(
    redisKey: string,
    updateApi: any, // Accept any type to handle non-function cases
    ttlThreshold: number = 30,
    cacheTTL: number = 360
  ): Promise<void> {
    const redisClient = configuration.redis.client.clientFrontEnd;

    try {
      await this.navMutex
      this.navMutex = (async () => {
        const ttl = await this.redisMultiService.getTTL(redisClient, redisKey);

        if (ttl < ttlThreshold) {
          if (typeof updateApi === 'function') {
            const updatedData = await updateApi();
            await this.redisMultiService.set(
              redisClient,
              redisKey,
              cacheTTL,
              JSON.stringify(updatedData)
            );
          } else {
            const passedValue = updateApi?.name || JSON.stringify(updateApi);
            this.logger.error(
              `Invalid updateApi: Passed value is not a function. Value passed: ${passedValue}`,
              MarketCatalogService.name
            )
          }
        }
      })();

      await this.navMutex
    } catch (error) {
      const functionName = updateApi?.name || 'Unknown Function/Value';
      this.logger.error(
        `Error fetching or updating cache in function "${functionName}": ${error}`,
        MarketCatalogService.name
      );
    }
  }


}









