import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import { Sport } from 'src/models/sport';


@Injectable()
export class SportService {
  constructor(private logger: LoggerService  )
  { }


 async getSports()
  {
    try{
       return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/sports`))?.data as Sport[];
    }catch (error) {
        this.logger.error(
          `Error   getSports(): ${error}`,
          SportService.name,
        );
      }
  }

}
