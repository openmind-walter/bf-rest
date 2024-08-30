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


  async getlistCurrentOrders(marketIds: string[]) {
    try {
      const headers: Record<string, string> = {};

      // Check if this.request.headers is an object
      if (typeof this.request.headers === 'object' && this.request.headers !== null) {
        Object.entries(this.request.headers).forEach(([name, value]) => {
          headers[name.toLowerCase()] = String(value); // Ensure all header names are lowercase and values are strings
        });
      }
  
      // Retrieve userMarketResponses for each marketId
      const userMarketResponses = await Promise.all(
        marketIds.map(marketId =>
          axios({
            method: 'GET',
            url: `${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_market/${marketId}`,
            headers,
          })
        )
      );
  
  
      // Flatten the results and filter out any empty results
      const userMarketData = userMarketResponses
        .map(response => response?.data?.result || [])
        .flat()
        .filter(result => result.length > 0);
        console.log(' get list Current Orders bet ids',userMarketData, ' for market ids',marketIds  )
      if (userMarketData.length === 0) return null;
  
      // Get all betIds
      const betIds = userMarketData.map(b => b.BF_BET_ID);
  
    
      const bfAccount = userMarketData[0]?.BF_ACCOUNT;
      if (!bfAccount) {
        this.logger.error(
          `Error: No BF_ACCOUNT found for the provided market IDs`,
          OrderService.name,
        );
        return null;
      }
  
      // Get the session key using the BF_ACCOUNT
      const response = await this.authBetfairService.getSessionKeyBfAccount(bfAccount);
      if (!response) {
        this.logger.error(
          `Error: Unable to get Betfair credentials for BF_ACCOUNT ${bfAccount}`,
          OrderService.name,
        );
        return null;
      }
  
      const { token, app_key } = response;
 
      const params = {
        betIds,
      };
  
      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + Operation.LIST_CURRENT_ORDERS,
        params: params,
        id: generatePacketID(),
      };

      const data = await this.authBetfairService.makeRequest(
        exchangeUrl, JSON.stringify(def), token, app_key
      );
        console.log('current  order response ', data?.data?.result)
      return data?.data?.result?.currentOrders || [];
    } catch (error) {
      this.logger.error(
        `Error in getlistCurrentOrders: ${error}`,
        OrderService.name,
      );
      return null;
    }
  }
  

}
