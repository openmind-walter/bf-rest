import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import { Group } from 'src/models/group';

@Injectable()
export class GroupService {

  constructor(private logger: LoggerService  )
  { }


  async getEnabledGroups(ids:number[],enabled)
  {
    try{
      return (await axios.get(`${process.env.API_SERVER_URL}/v1/api/groups/enabled/${ids}/${enabled}`))?.data as  Group[];
    }catch (error) {
      this.logger.error(
        `Error   getEnabledGroup: ${error}`,
        GroupService.name,
      );
    }



  }


 }
