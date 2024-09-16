import { Inject, Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import { BetStatus, MarketCatalogue, Operation } from 'src/models';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';
import configuration from 'src/configuration';
import axios from 'axios';
import { REQUEST } from '@nestjs/core';
import { CurrentOrder } from 'src/models/currentOrder';
import { MarketCatalogService } from './market.catalog.service';
import { eventTypeFixturesMapping } from 'src/utlities/navaigation';
import { PendingBet } from 'src/models/pending_bet';
const { exchangeUrl } = configuration.betfair;
@Injectable()
export class OrderService {

  constructor(private logger: LoggerService, private authBetfairService: AuthBetfairService, private marketCatalogService: MarketCatalogService) { }
  async getSettledOrder(betIds: string[], customerOrderRefs: string[], bf_username: string,  betStatus:BetStatus ) {
    try {  
      const response = await this.authBetfairService.getSessionKeyBfAccount(bf_username);
      if (!response) {
        this.logger.error(
          `Get Settled order betfair credential not found  for user name:${bf_username}`,
          OrderService.name,
        );
        return null;
      }
      const { token, app_key } = response
      const params = {
        betStatus,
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
      return await Promise.all(response?.map(async (res) => {
        if (res?.token) {

          const { token, app_key, bf_username } = res
          const def = {
            jsonrpc: '2.0',
            method: 'AccountAPING/v1.0/' + Operation.GET_ACCOUNT_FUNDS,
            id: generatePacketID(),
          };
          const data = await this.authBetfairService.makeRequest(
            configuration.betfair.ACCOUNT_URLS.accounts, JSON.stringify(def), token, app_key)
          return { bf_username, type: 'quote', balance: data?.data?.result }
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


  async getAccountFundsBF() {
    try {
      const response = (await this.authBetfairService.getAllBetfairAccountToken())
      console.log(response)
      return (await Promise.all(response?.map(async (res) => {
        if (res?.token) {
          const { token, app_key, bf_username } = res
          const def = {
            jsonrpc: '2.0',
            method: 'AccountAPING/v1.0/' + Operation.GET_ACCOUNT_FUNDS,
            id: generatePacketID(),
          };
          const data = await this.authBetfairService.makeRequest(
            configuration.betfair.ACCOUNT_URLS.accounts, JSON.stringify(def), token, app_key)
          return { bf_username, type: 'bf', balance: data?.data?.result }
        }
        return
      })))?.filter(r => r !== null);

    } catch (error) {
      this.logger.error(
        ` Get Account Funds ${error}`,
        OrderService.name,
      );
    }
  }


  async getlistCurrentOrderOfUser(userId: string, eventIds?, marketIds?, eventTypeParmsIds?) {
    try {
      const eventTypeIds = eventTypeParmsIds
        ? eventTypeParmsIds?.map(e => eventTypeFixturesMapping [e] || e)
        : []; 
      const userMarketResponse = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_pending/${userId}`);
      let userMarketData = (userMarketResponse?.data?.result || [] )as PendingBet[];
      if (userMarketData.length === 0) return [];
      if (eventIds?.length > 0) {
        userMarketData = userMarketData.filter(p =>
          eventIds.includes(String(p?.EVENT_ID)) || eventIds.includes(Number(p?.EVENT_ID))
        );
      }
      if (marketIds?.length > 0) {
        userMarketData = userMarketData.filter(p =>
          marketIds.includes(String(p?.MARKET_ID)) || marketIds.includes(Number(p?.MARKET_ID))
        );
      }

      if (eventTypeIds?.length > 0) {
        userMarketData = userMarketData.filter(p =>
          eventTypeIds.includes(String(p?.SPORT_ID)) || eventTypeIds.includes(Number(p?.SPORT_ID))
        );
      }
      const betIds = userMarketData.map(bet => bet?.BF_BET_ID);
      const bfAccount = userMarketData[0]?.BF_ACCOUNT;

      if (!bfAccount)  return [];


      // Retrieve session key using BF_ACCOUNT
      const sessionKeyResponse = await this.authBetfairService.getSessionKeyBfAccount(bfAccount);
      if (!sessionKeyResponse) {
        this.logger.error(`Error: Unable to get Betfair credentials for BF_ACCOUNT ${bfAccount}`, OrderService.name);
        return [];
      }

      const { token, app_key } = sessionKeyResponse;
      const requestPayload = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + Operation.LIST_CURRENT_ORDERS,
        params: { betIds },
        id: generatePacketID(),
      };

      // Make request to Betfair API to fetch current orders
      const orderResponse = await this.authBetfairService.makeRequest(
        exchangeUrl,
        JSON.stringify(requestPayload),
        token,
        app_key,
      );

    let currentOrders = orderResponse?.data?.result?.currentOrders || [];
      
      if (currentOrders.length === 0) return [];
      currentOrders= currentOrders.sort((a, b) => new Date(b?.placedDate).getTime() - new Date(a?.placedDate).getTime())
      return Promise.all(currentOrders.map(async (order: CurrentOrder) => {
        const markets = await this.marketCatalogService.getMarkets([order.marketId]) as [MarketCatalogue];
        if (markets?.length > 0) {
          const market = markets[0];
          return {
            marketName: market?.marketName,
            eventName: market?.event.name,
            competitionName: market?.competition?.name,
            runnerName: market.runners?.find(runner => runner.selectionId === order.selectionId)?.runnerName,
            eventId: market?.event?.id,
            betSize:userMarketData?.find(o=>o.BF_BET_ID==order.betId)?.SIZE,
            ...order
          };
        }
        return order;
      }));

    } catch (error) {
      this.logger.error(`Error in getlistCurrentOrderOfUser: ${error.message}`, OrderService.name);
      return [];
    }
  }

  async getlistCurrentOrders(marketIds: string[], user_id: string) {
    try {
      const userMarketResponses = await Promise.all(
        marketIds.map(marketId =>
          axios({
            method: 'GET',
            url: `${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_market/${user_id}/${marketId}`,

          })
        )
      );

      userMarketResponses?.forEach(p => console.log(p?.data))
      const userMarketData = userMarketResponses
        .map(response => response?.data?.result || [])
        .flat()
        .filter(result => result.length > 0);
      console.log(`get list Current user ${user_id} Orders bet ids`, userMarketData, ' for market ids', marketIds)
      if (userMarketData.length === 0) return null;


      // Get all betIds
      const betIds = userMarketData.map(b => b?.BF_BET_ID);
      const bfAccount = userMarketData[0]?.BF_ACCOUNT;
      if (!bfAccount) {
        this.logger.error(
          `Error: No BF_ACCOUNT found for the provided market IDs`,
          OrderService.name,
        );
        return [];
      }

      // Get the session key using the BF_ACCOUNT
      const response = await this.authBetfairService.getSessionKeyBfAccount(bfAccount);
      if (!response) {
        this.logger.error(
          `Error: Unable to get Betfair credentials for BF_ACCOUNT ${bfAccount}`,
          OrderService.name,
        );
        return [];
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
      return [];
    }
  }


}
