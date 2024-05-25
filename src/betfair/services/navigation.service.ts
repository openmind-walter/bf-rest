import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { NavMenu } from 'src/models/NavMenu';
import { Root } from 'src/models/navigation';
import { RedisService } from 'src/redis/redis.service';
import { CachedKeys } from 'src/utlities';
import { convertEventTypeToNavMenu, findEventTypesById, findEventTypesGroupById } from 'src/utlities/navaigation';
import { AuthBetfairService } from './auth.betfair.service';
import { SportService } from './sport.service';

@Injectable()
export class NavigationService {
  constructor(private logger: LoggerService,
    private sportService: SportService,
    private authBetfairService:AuthBetfairService,
    private redisService: RedisService
  ) { }

    /**
   * Fetches the navigation menu from Betfair API using authentication token.
   * @returns {Promise<Root>} A promise that resolves to a Root object containing the navigation menu.
   */
  async getNavigationMenu() {
    try {

      const response= await this.authBetfairService.getBetfairAuthRedisToken();
        if(!response) return
      const  {token,app_key} =response

      return (await this.authBetfairService.makeRequest(
        configuration.betfair.navigationUrl,
        "",
        token,
        app_key,
      ))?.data as Root;

    } catch (err) {
      this.logger.error(
        `Error get    : ${err}`,
         NavigationService.name,
      );

  }
}

  /**
   * Fetches sport details by sport ID and converts it to navigation menu format.
   * @param {number | string} id - The ID of the sport to fetch details for.
   * @returns {Promise<NavMenu>} A promise that resolves to a NavMenu object containing the sport details.
   */
async getSport(id){
  try{
    const sports= await this.sportService.getSports()
    if( sports?.length >0)
      {
     const sportsIds=sports.map(sport=>sport.SPORT_ID);
     const rootMenuString= await this.redisService.get(CachedKeys.getBetfairNavigationCacheKey())

     if(rootMenuString)
      {
     const rootMenu=JSON.parse(rootMenuString);
       const  eventType= findEventTypesById( rootMenu,sportsIds)?.find(eventType=>eventType.id?.toString()==id?.toString())

       return convertEventTypeToNavMenu(eventType)
      }
     }
     return  null;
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
async  getGroup(id)
{
  try{
    const sports= await this.sportService.getSports()
    if( sports?.length >0)
      {
     const sportsIds=sports.map(sport=>sport.SPORT_ID);
     const rootMenuString= await this.redisService.get(CachedKeys.getBetfairNavigationCacheKey())

     if(rootMenuString)
      {
     const rootMenu=JSON.parse(rootMenuString);
       const  eventTypes= findEventTypesById( rootMenu,sportsIds)
       return findEventTypesGroupById( eventTypes,id)
      }
     }
     return  [];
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
async getSports() {
  try {
    const sports= await this.sportService.getSports()

    if( sports?.length >0)
      {
     const sportsIds=sports.map(sport=>sport.SPORT_ID);

     const rootMenuString= await this.redisService.get(CachedKeys.getBetfairNavigationCacheKey())
     if(rootMenuString)
      {

        const rootMenu=JSON.parse(rootMenuString);
       const  eventTypes= findEventTypesById( rootMenu,sportsIds)
             return  eventTypes?.map(eventType=>new NavMenu(eventType.id,eventType.name,'EVENT_TYPE',[]));
      }
     }
     return  [];
  } catch (error) {
    this.logger.error(
      `Error   navigation getSports ${error}`,
      NavigationService.name,
    );
  }
}



  }












