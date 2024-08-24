import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import { Operation } from 'src/models';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';
import configuration from 'src/configuration';
const { exchangeUrl } = configuration.betfair;
@Injectable()
export class OrderService {

  constructor(private logger: LoggerService, private authBetfairService: AuthBetfairService) { }
  async getSettledOrder(betIds: string[],customerOrderRefs:string[],bf_username:string) {
    try {
      const response = await this.authBetfairService.getSessionKeyBfAccount(bf_username);
      if (!response) {
        this.logger.error(
          `Get Settled order betfair credential not found  for userneme:${bf_username}`,
          OrderService.name,
        );
        return  null; 
      }
      const { token, app_key } = response
      const params = {
        betStatus: "SETTLED",
        betIds,
        customerOrderRefs,
        settledDateRange: {}
      }

      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + Operation.LIST_CLEARED_ORDERS,
        params: params,
        id: generatePacketID(),
      };

      const data = await this.authBetfairService.makeRequest(
        exchangeUrl, JSON.stringify(def), token, app_key);
      return data?.data?.result.clearedOrders ? data?.data?.result.clearedOrders : []
    } catch (error) {
      this.logger.error(
        ` Get Settled order ${error}`,
        OrderService.name,
      );
    }
  }


  async getAccountFundsQuote() {
    try {
      const response = await this.authBetfairService.getAllBetfairToken();
      return await Promise.all( response?.map(async(res)=>{
      if (res?.token) {

      const { token, app_key ,bf_username} = res
      const def = {
        jsonrpc: '2.0',
        method: 'AccountAPING/v1.0/' + Operation.GET_ACCOUNT_FUNDS,
        id: generatePacketID(),
      };
      const data = await this.authBetfairService.makeRequest(
        configuration.betfair.ACCOUNT_URLS.accounts, JSON.stringify(def), token, app_key)
        return {bf_username,type:'quote', balance:data?.data?.result}
      }
      return
      }))
    
    } catch (error) {
      this.logger.error(
        ` Get Account Funds ${error}`,
        OrderService.name,
      );
    }
  }


  async   getAccountFundsBF() {
    try {
      const response = (await this.authBetfairService.getAllBetfairAccountToken())
      console.log(response)
      return (await Promise.all( response?.map(async(res)=>{
        if (res?.token) {
        const { token, app_key ,bf_username} = res
        const def = {
          jsonrpc: '2.0',
          method: 'AccountAPING/v1.0/' + Operation.GET_ACCOUNT_FUNDS,
          id: generatePacketID(),
        };
        const data = await this.authBetfairService.makeRequest(
          configuration.betfair.ACCOUNT_URLS.accounts, JSON.stringify(def), token, app_key)
          return {bf_username,type:'bf', balance:data?.data?.result}
        }
        return
        })))?.filter(r=>r!==null);
    
    } catch (error) {
      this.logger.error(
        ` Get Account Funds ${error}`,
        OrderService.name,
      );
    }
  }

}
