import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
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
        `Error in getSports(): ${error}`,
        SportService.name,
      );
    }
  }

  /**
   * Fetches the sport details by sport ID from the API server.
   * @param {number | string} sport_id - The ID of the sport to fetch details for.
   * @returns {Promise<Sport>} A promise that resolves to a Sport object containing the details of the specified sport.
   */
  async getSportBySportId(sport_id: number | string): Promise<Sport> {
    try {
      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/sports/bySportId/${sport_id}`))?.data?.result[0];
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
      const sportIds = (await this.getSports())?.map(sport => sport?.SPORT_ID)
      if (sportIds) {
        await this.redisMultiService.set(configuration.redis.client.clientFrontEnd, CachedKeys.getSportIdsCacheKey(), 30000000, sportIds.join(','))
        return sportIds;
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
  async getCachedSports() {
    try {
      const sportIds = await this.redisMultiService.get(configuration.redis.client.clientFrontEnd,CachedKeys.getSportIdsCacheKey())
      return sportIds ? sportIds.split(',') : await this.updateCachedSports()
    } catch (error) {
      this.logger.error(
        `Error in  getCachedSport: ${error}`,
        SportService.name,
      );
    }

  }
}
