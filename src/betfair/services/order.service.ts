

import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';

@Injectable()
export class OrderService {

    constructor(private logger: LoggerService){}
    async getSettledOrder(betIds:string[])
    {
        try{
       
      const  params  = {
                betStatus: "SETTLED",
                betIds,
                settledDateRange: {}
            }

    //              const def = {
    //     jsonrpc: '2.0',
    //     method: 'SportsAPING/v1.0/' + method,
    //     params: params,
    //     id: generatePacketID(),
    //   };








        } catch (error) {
            this.logger.error(
              ` Get Settled order ${error}`,
              OrderService .name,
            );
          }
    }



 }
