import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { ActiveSport } from 'src/models/activeSport';
import { Sport } from 'src/models/sport';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys } from 'src/utlities';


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
        `in get Sports from API service: ${error}`,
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
      if (sports?.length > 0) {
        return sports?.find(sport => sport?.SPORT_ID == sport_id) as Sport
      }
    } catch (error) {
      this.logger.error(
        ` get Sport by sport by id: ${error}`,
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
      const sports = await this.getSports();
      if (sports?.length > 0) {
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd, CachedKeys.getSportIdsCacheKey(), 282800, JSON.stringify(sports))
        return sports;
      }
      else
        this.logger.error(
          `Unable to get sports from API service`,
          SportService.name,
        );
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
      const sportsData = await this.getCachedSports();
      if (sportsData?.length > 0) {
        return sportsData?.map(sport => sport?.SPORT_ID)
      }
    } catch (error) {
      this.logger.error(
        `in  get cached sport: ids ${error}`,
        SportService.name,
      );
    }

  }

  async getCachedSports(): Promise<Sport[] | undefined> {
    try {
      const sportsData = await this.redisMultiService.get(
        configuration.redis.client.clientFrontEnd,
        CachedKeys.getSportIdsCacheKey()
      );
      if (sportsData && sportsData?.length > 0) {
        const sports: Sport[] = JSON.parse(sportsData);
        if (sports.length > 0) {
          return sports;
        }
      }
      return await this.updateCachedSports();
    } catch (error) {
      this.logger.error(`in get Cached Sports : ${error}`, SportService.name);
      return undefined;
    }
  }


  async getSportOfDomainName(domainName: string) {
    try {

      // const activeSportWLData = await this.redisMultiService.get(
      //   configuration.redis.client.clientFrontEnd, 
      //   CachedKeys.getSportIdsCacheWLKey(domainName)
      // );

      // if (activeSportWLData) return JSON.parse(activeSportWLData);

      const response = await axios.get(`${process.env.API_SERVER_URL}/v1/api/white_label_active_sport/${domainName}`);
      console.log(response?.data);
  
      // if (response?.data?.result && response?.data?.result?.length > 0) {
      //   const wls = response?.data?.result[0] as ActiveSport;

      //   await this.redisMultiService.set(
      //     configuration.redis.client.clientFrontEndPub, 
      //     CachedKeys.getSportIdsCacheWLKey(wls.DOMAIN_NAME), 
      //     90000000, 
      //     JSON.stringify(wls.SPORT_IDS) 
      //   );
  
      //   return wls.SPORT_IDS;
      // }
    } catch (error) {
      this.logger.error(`get active Sport Of white label : ${error}`, SportService.name);
      return [];
    }
  }
  

}
