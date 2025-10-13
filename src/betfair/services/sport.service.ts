import { Inject, Injectable } from '@nestjs/common';
import { AxiosInstance } from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { Sport } from 'src/models/sport';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys, formatToCustomDateString } from 'src/utlities';


@Injectable()
export class SportService {
  constructor(
    @Inject('AXIOS_POOL_INSTANCE') private readonly axios: AxiosInstance,
    private logger: LoggerService, private redisMultiService: RedisMultiService) { }

  /**
   * Fetches the list of all sports from the API server.
   * @returns {Promise<Sport[]>} A promise that resolves to an array of Sport objects.
   */
  private async getSports(): Promise<Sport[]> {
    try {
      return (await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/sports`))?.data?.result as Sport[];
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
      return null;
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
      const wSSportsIds = process.env.WS_EVENT_TYPE_IDS
        ? process.env.WS_EVENT_TYPE_IDS.split(',').map(id => parseInt(id))
        : [];
      const configSports = configuration.betfair.activeSport

      if (sportsData && sportsData?.length > 0) {
        const sports: Sport[] = JSON.parse(sportsData);

        if (sports.length > 0) {
          return sports.filter(sport =>
            wSSportsIds.includes(Number(sport.SPORT_ID)),
          ).filter(sport =>
            configSports.includes(Number(sport.SPORT_ID).toString()),
          );
        }
      }
      const updatedSports = await this.updateCachedSports();
      return updatedSports?.filter(sport =>
        wSSportsIds.includes(Number(sport.SPORT_ID)),
      ).filter(sport =>
            configSports.includes(Number(sport.SPORT_ID).toString()),
          );;
    } catch (error) {
      this.logger.error(`in getCachedSports: ${error}`, SportService.name);
      return [];
    }
  }





}
