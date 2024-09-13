import { Injectable, OnModuleInit } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys, formatToCustomDateString, sleep } from 'src/utlities';
import { MarketCatalogService } from './market.catalog.service';
import { NavigationService } from './navigation.service';
import { SportService } from './sport.service';
import { Cron } from '@nestjs/schedule';
import { Cache } from '@nestjs/cache-manager';






@Injectable()
export class MarketUpdateService   implements OnModuleInit {
  constructor(
    private marketCatalogService: MarketCatalogService,
    private redisService: RedisMultiService,
    private logger: LoggerService,
    private navigationService: NavigationService,
    private redisMultiService: RedisMultiService,
    private sportService: SportService,
    private readonly cacheManager: Cache
  ) {
 
  }
  onModuleInit() {
    this.cleanupRedis();
setTimeout(() => {
  this.updateActiveSports();
  this.subscribeDBSportUpdate();
  this.naviagationUpdate()
  this.marketCataloguesUpdate()
}, 4000);
  }


  @Cron('0 * * * *') 
  async cleanupRedis() {
    try {
      await this.cacheManager.reset();
    } catch (err) {
      this.logger.error('Error during Redis cache cleanup', err);
    }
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
 async marketCataloguesUpdate() {
    try {
      const sportsIds = await this.sportService.getCachedSportsID();
      if (sportsIds?.length)
        for (const local of configuration.betfair.localeSupported) {
          const marketCatalogs = [];
          
          for (const sportsId of sportsIds) {
            try {
              const result = await this.marketCatalogService.getMarketUpdate(
                configuration.betfair.marketCatalogNumberMarketsPerRequest,
                local,
                [sportsId]
              );
              
              // if (result?.length > 0) {
              //   console.log(formatToCustomDateString(new Date()), 'BF-REST', MarketUpdateService.name, `Market cache updated for sport ${sportsId}`, result.length);
              // }
              
              marketCatalogs.push(...(result?.length === 0 ? [] : result));
              
              // Wait for 3 seconds before the next request
              await sleep(3000);
            } catch (error) {
              console.error(formatToCustomDateString(new Date()), 'BF-REST', `Failed to fetch market update for sportsId ${sportsId}:`, error);
            }
          }
          const sortedMarketCatalogs = marketCatalogs.sort((a, b) => new Date(b.marketStartTime).getTime() - new Date(a.marketStartTime).getTime());
  
          if (sortedMarketCatalogs.length > 0) {
            await this.redisService.set(
              configuration.redis.client.clientFrontEnd,
              CachedKeys.getMarketCatalogueCacheKey(local),
              configuration.betfair.marketCatalogueTtl,
              JSON.stringify(marketCatalogs),
            );
            console.log(formatToCustomDateString(new Date()), 'BF-REST', MarketUpdateService.name, 'Market cache updated for local',  local,`Sport ${sportsIds}  :`, sortedMarketCatalogs.length);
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

   private async   updateSportFixture()
  {   
    try {    
    await  this.navigationService.updateSoccerFixtures() 
  } catch (error) {
    this.logger.error(
      `error update sport fixture: ${error}`,
      MarketUpdateService.name,
    );
  }
  }

async naviagationUpdate() {
    try {
      const naviagations = await this.navigationService.getNavigationMenu();
      if (naviagations) 
      {
        await this.updateSportFixture()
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
