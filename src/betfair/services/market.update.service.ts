import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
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
    private sportSerice: SportService,

  ) {
    this.naviagationUpdate();
    this.subscribeDBSportUpdate();
  
  }





  /**
 * This function subscribes to a specific Redis topic  it calls the `updateCachedSports`
 *  method of the SportService to refresh the cached sports data.
 * @returns {Promise<void>} A promise that resolves when the subscription is set up.
 */
  async subscribeDBSportUpdate() {
    await this.redisMultiService.subscribe(configuration.redis.client.clientFrontEndSub,
      CachedKeys.getSportDBChangeCacheKey(), async () => {
        const data = await this.sportSerice.updateCachedSports();
        if (data) console.log(formatToCustomDateString(new Date()), MarketUpdateService.name, ' Active Sports updated');
      }
    )
  }
  







  /**
   * Periodically updates the market catalogues every minute.
   * Fetches market updates and updates the cache with market catalogues and active market IDs.
   */
  // @Cron(CronExpression.EVERY_MINUTE)
  private async marketCataloguesUpdate() {
    try {
      for (const local of configuration.betfair.localeSupported) {
        const marketCatalogs = await this.marketCatalogService.getMarketUpdate(
          configuration.betfair.marketCatalogNumberMarketsPerRequest,
          local,
        );
      
        if (marketCatalogs) {
          if (configuration.betfair.defualtLocal === local)
            await Promise.all(marketCatalogs.map(async (marketCatalog) => {
              // await this.marketDetailsService.createMarketDetails(marketCatalog);
            }))
          await this.redisService.set(
            configuration.redis.client.clientFrontEnd,
            CachedKeys.getMarketCatalogueCacheKey(local),
            configuration.betfair.marketCatalogueTtl,
            JSON.stringify(marketCatalogs),
          );

          if (local == configuration.betfair.defualtLocal) {
            const marketIds = marketCatalogs
              .map((market) => market.marketId)
              .join(',');
            await this.redisService.publish(
              configuration.redis.client.clientFrontEndPub,
              CachedKeys.getBetfairMarketIdsCacheKey(),
              marketIds,
            );

            await this.redisService.set(
              configuration.redis.client.clientFrontEnd,
              CachedKeys.getBetfairMarketIdsCacheKey(),
              configuration.betfair.marketActiveIdsTtl,
              JSON.stringify(marketIds),
            );
            console.log(formatToCustomDateString(new Date()), MarketUpdateService.name, ' Active market ids updated')
          }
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
 private  async naviagationUpdate() {
    try {

      const   activeMarketIds=await this.navigationService.getNavigationMarketids();

      await this.redisMultiService.publish(configuration.redis.client.clientFrontEndPub,
        CachedKeys.getBetfairMarketIdsCacheKey(),
        activeMarketIds?.join(','),
      );

      await this.redisMultiService.set(configuration.redis.client.clientBackendEndPub,
        CachedKeys.getBetfairMarketIdsCacheKey(),   configuration.betfair.marketActiveIdsTtl,
        activeMarketIds?.join(','),
      );

      await  this.sportSerice.updateCachedSports();
      const naviagations = await this.navigationService.getNavigationMenu();

      if (naviagations) {
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd,
          CachedKeys.getBetfairNavigationCacheKey(),
          3900,
          JSON.stringify(naviagations),
        );


        const marketIds= await  this.navigationService.getNavigationMarketids();
        if(marketIds.length>0)
      {  
        await this.redisMultiService.set(configuration.redis.client.clientBackEnd,
          CachedKeys.getBetfairMarketIdsCacheKey(),
          3900,
          marketIds.join(','),
        );
           await this.redisMultiService.publish(configuration.redis.client.clientBackendEndPub,
          CachedKeys.getBetfairMarketIdsCacheKey(),marketIds.join(','));
      }

        console.log(formatToCustomDateString(new Date()), MarketUpdateService.name, 'Menu naviagation updated');
      }
    } catch (error) {
      this.logger.error(
        `error marketCataloguesUpdate : ${error}`,
        MarketUpdateService.name,
      );
    }
  }
}
