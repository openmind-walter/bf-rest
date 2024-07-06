import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys, formatToCustomDateString, sleep } from 'src/utlities';
import { MarketCatalogService } from './market.catalog.service';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';



@Injectable()
export class MarketUpdateService {
  constructor(
    private marketCatalogService: MarketCatalogService,
    private redisService: RedisMultiService,
    private logger: LoggerService,
    private navigationService: NavigationService,
    private redisMultiService: RedisMultiService,
    private sportService: SportService,

  ) {
    this.updateActiveSports();
    this.subscribeDBSportUpdate();
  }


  async updateActiveSports() {
    try {
      const sports = await this.sportService.updateCachedSports();
      if (sports?.length) {
        await this.marketCataloguesUpdate()
        await this.naviagationUpdate();
      }
      else
        this.logger.error(
          ` Update  Active Sports from API Server `,
          MarketUpdateService.name,
        );
    } catch (error) {
      this.logger.error(
        ` Update  Active Sports : ${error}`,
        MarketUpdateService.name,
      );
    }
  }



  /**
 * This function subscribes to a specific Redis topic  it calls the `updateCachedSports`
 *  method of the SportService to refresh the cached sports data.
 * @returns {Promise<void>} A promise that resolves when the subscription is set up.
 */
  async subscribeDBSportUpdate() {
    await this.redisMultiService.subscribe(configuration.redis.client.clientFrontEndSub,
      CachedKeys.getSportDBChangeCacheKey(), async () => {
        const data = await this.sportService.updateCachedSports();
        if (data) console.log(formatToCustomDateString(new Date()), MarketUpdateService.name, ' Active Sports updated');
      }
    )
  }



  /**
   * Periodically updates the market catalogues every minute.
   * Fetches market updates and updates the cache with market catalogues and active market IDs.
   */
  @Cron("0 */5 * * * *")
  private async marketCataloguesUpdate() {
    try {
      const sportsIds = await this.sportService.getCachedSportsID();
      if (sportsIds?.length)
        for (const local of configuration.betfair.localeSupported) {
          const marketCatalogs = (await Promise.all(
            sportsIds.map(async (sportsId) => {
              try {
                const result = await this.marketCatalogService.getMarketUpdate(
                  configuration.betfair.marketCatalogNumberMarketsPerRequest,
                  local,
                  [sportsId]
                );
                console.log(formatToCustomDateString(new Date()),'BF-REST' ,MarketUpdateService.name, `Market cache updated of sport ${sportsId} `,result.length)
                return  result?.length==0?[]:result;
              } catch (error) {
                console.error(formatToCustomDateString(new Date()),'BF-REST',`Failed to fetch market update for sportsId ${sportsId}:`, error);
                 return []
              }
            })
        ))     
          .flat().sort((a, b) => new Date(b.marketStartTime).getTime() - new Date(a.marketStartTime).getTime());
       
          if (marketCatalogs?.length>0) {
            await this.redisService.set(
              configuration.redis.client.clientFrontEnd,
              CachedKeys.getMarketCatalogueCacheKey(local),
              configuration.betfair.marketCatalogueTtl,
              JSON.stringify(marketCatalogs),
            );
            console.log(formatToCustomDateString(new Date()),'BF-REST',MarketUpdateService.name, 'Market cache updated local', local,marketCatalogs.length )
          }
          await sleep(5000);
        }
    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }

  /**
   * Periodically updates the navigation menu every hour.
   * Fetches the navigation menu and updates the cache with the navigation data.
   */
  @Cron('0 0-23/1 * * *')
  private async naviagationUpdate() {
    try {
      const naviagations = await this.navigationService.getNavigationMenu();
      if (Object.keys(naviagations)?.length !== 0) {
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd,
          CachedKeys.getBetfairNavigationCacheKey(),
          9900,
          JSON.stringify(naviagations),
        );
        const marketIds = await this.navigationService.getNavigationMarketids();
        if (marketIds?.length > 0) {
          await this.redisMultiService.set(configuration.redis.client.clientBackEnd,
            CachedKeys.getBetfairMarketIdsCacheKey(),
            3900,
            marketIds.join(','),
          );
          await this.redisMultiService.publish(configuration.redis.client.clientBackendEndPub,
            CachedKeys.getBetfairMarketIdsCacheKey(), marketIds.join(','));
        }      
        console.log(formatToCustomDateString(new Date()),'BF-REST',MarketUpdateService.name, 'Menu naviagation updated');
      }




    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }
}
