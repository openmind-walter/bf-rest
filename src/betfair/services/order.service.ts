import { Inject, Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import { Operation } from 'src/models';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';
import configuration from 'src/configuration';
import axios from 'axios';
import { REQUEST } from '@nestjs/core';
const { exchangeUrl } = configuration.betfair;
@Injectable()
export class OrderService {

  constructor(private logger: LoggerService, private authBetfairService: AuthBetfairService,   @Inject(REQUEST) private readonly request: Request) { }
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
      return data?.data?.result?.clearedOrders ? data?.data?.result?.clearedOrders : []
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


  async getlistCurrentOrders(marketId)
  {
    try{

      const headers: Record<string, string> = {};
      this.request.headers.forEach((value: string, name: string) => {
        headers[name] = value;
      });
      const userMarketResponse = await axios({
        method: 'GET',
        url: `${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_market/${marketId}`,
        headers,
      });
   
      if( userMarketResponse?.data?.result.length<1 ) return null
     const  betIds=userMarketResponse?.data?.result?.map(b=>b.BF_BET_ID);
      const response = await this.authBetfairService. getSessionKeyBfAccount(userMarketResponse?.data?.result[0].BF_ACCOUNT);
      if (! !response || !userMarketResponse?.data?.result[0].BF_ACCOUNT) {
        this.logger.error(
          `Error Get  Current order betfair credential for user name ${userMarketResponse?.data?.result[0].BF_ACCOUNT} `,
          OrderService.name,
        );
        return  null; 
      }
      const { token, app_key } = response
      const params = {
        betIds,
      }

      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/'+ Operation.LIST_CURRENT_ORDERS,
        params: params,
        id: generatePacketID(),
      };

      const data = await this.authBetfairService.makeRequest(
        exchangeUrl, JSON.stringify(def), token, app_key);
        return data?.data?.result?.currentOrders ? data?.data?.result.currentOrders: []

    } catch (error) {
      this.logger.error(
        `get list Current Orders ${error}`,
        OrderService.name,
      );
    }

  }

}
