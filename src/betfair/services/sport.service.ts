import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import { EntryType } from 'src/models/entryTypeLevel';
import { MarketplaceNavEntry } from 'src/models/marketplaceNavEntry';
import { Sport } from 'src/models/sport';


@Injectable()
export class SportService {
  constructor(private logger: LoggerService) { }


  async getSports() {
    try {
      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/sports`))?.data as Sport[];
    } catch (error) {
      this.logger.error(
        `Error   getSports(): ${error}`,
        SportService.name,
      );
    }
  }


  async getSportBySportId(sport_id) {
    try {
      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/sports/bySportId/${sport_id}`))?.data.result[0] ;
    } catch (error) {
      this.logger.error(
        `Error   getSports(): ${error}`,
        SportService.name,
      );
    }
  }

  async getSportDto(id) {
    try {
      const sports= await this.getSports()

      if( sports?.length >0)
        {
       const sportsIds=sports.map(sport=>sport.id);




        }

       return  [];
    } catch (error) {
      this.logger.error(
        `Error    getSportDto ${error}`,
        SportService.name,
      );
    }




  }

  toNavEntry(sportDao: Sport): MarketplaceNavEntry {
    const marketplaceNavEntry = new MarketplaceNavEntry();
    marketplaceNavEntry.id = sportDao.id;
    marketplaceNavEntry.type = EntryType.EVENT_TYPE;
    marketplaceNavEntry.name = sportDao.name;
    return marketplaceNavEntry;
  }





}
