import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { Sport } from 'src/models/sport';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys } from 'src/utlities';
import { json } from 'stream/consumers';

@Injectable()
export class SportService {
  constructor(private logger: LoggerService, private redisMultiService: RedisMultiService) { }

  /**
   * Fetches the list of all sports from the API server.
   * @returns {Promise<Sport[]>} A promise that resolves to an array of Sport objects.
   */
  private async getSports(): Promise<Sport[]> {
    try {
      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/sports`))?.data?.result as Sport[];
    } catch (error) {
      this.logger.error(
        `Error in getSports(): ${error}`,
        SportService.name,
      );
    }
  }

  /**
   * Fetches the sport details by sport ID from the API server.
   * @param {number | string} sport_id - The ID of the sport to fetch details for.
   */
  async getSportBySportId(sport_id: number | string) {
    try {
      const sports = await this.getCachedSports()
      if(sports)
       {
       return  sports?.find(sport=>sport?.SPORT_ID ==sport_id) as Sport
       }
    } catch (error) {
      this.logger.error(
        `Error in getSportBySportId(): ${error}`,
        SportService.name,
      );
    }
  }
  /**
   * Updates the cached sport IDs in Redis.
  
   * @returns {Promise<string[]>} - An array of sport IDs. If an error occurs, it logs the error
   *                                and the function does not return a value.
   */
  async updateCachedSports() {
    try {
      const sports = (await this.getSports());
      if (sports) {
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd, CachedKeys.getSportIdsCacheKey(), 30000000, JSON.stringify(sports))
        return sports;
      }
    } catch (error) {
      this.logger.error(
        `Error in updateCachedSport: ${error}`,
        SportService.name,
      );
    }
  }

  /**
 * Retrieves cached sport IDs from Redis.
 * @returns {Promise<string[]>} - An array of sport IDs.
 * @throws This function logs an error if an exception occurs during the retrieval process.
 */
  async getCachedSportsID() {
    try {
      const sportsData = await this. getCachedSports();
       if(sportsData)
        {
           return JSON.parse(sportsData)?.map(sport => sport?.SPORT_ID)
        }
    } catch (error) {
      this.logger.error(
        `Error in  getCachedSport: ${error}`,
        SportService.name,
      );
    }

  }




  async getCachedSports() {
    try {
      const  f=await this.updateCachedSports();
      if( f)
        {
          const sportsData = await this.redisMultiService.get(configuration.redis.client.clientFrontEnd,CachedKeys.getSportIdsCacheKey())
          if(sportsData)
            {
               return JSON.parse(sportsData)
            }
            else 
            
          return  await this.updateCachedSports;

        }

        
    } catch (error) {
      this.logger.error(
        `Error in  getCachedSport: ${error}`,
        SportService.name,
      );
    }

  }
}
