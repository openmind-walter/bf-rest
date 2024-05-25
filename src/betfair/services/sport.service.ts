import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import { Sport } from 'src/models/sport';

@Injectable()
export class SportService {
  constructor(private logger: LoggerService) {}

  /**
   * Fetches the list of all sports from the API server.
   * @returns {Promise<Sport[]>} A promise that resolves to an array of Sport objects.
   */
  async getSports(): Promise<Sport[]> {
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
}
