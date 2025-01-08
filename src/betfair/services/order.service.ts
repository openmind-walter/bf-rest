import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { BetStatus, MarketCatalogue, Operation } from 'src/models';
import { CurrentOrder } from 'src/models/currentOrder';
import { PendingBet } from 'src/models/pending_bet';
import { generatePacketID } from 'src/utlities';
import { eventTypeFixturesMapping } from 'src/utlities/navaigation';
import { AuthBetfairService } from './auth.betfair.service';
import { MarketCatalogService } from './market.catalog.service';
import { MarketBook } from 'src/models/marketBook';
import { ReplaceOrderDto } from '../dto/replaceOrder';
import { PendingUserOrderBetDto } from '../dto/PendingUserDBOrderBetDto';

import { SelectionDetails } from 'src/models/selectionDetails';
import { MarketDetails } from 'src/models/marketDetails';
const { exchangeUrl } = configuration.betfair;
@Injectable()
export class OrderService {

  constructor(private logger: LoggerService, private authBetfairService: AuthBetfairService, private marketCatalogService: MarketCatalogService) { }
  async getSettledOrder(betIds: string[], customerOrderRefs: string[], bf_username: string, betStatus: BetStatus) {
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


  async getListCurrentOrdersForUser(userId: string, eventIds?: string[], marketIds?: string[], eventTypeParamIds?: string[], locale?: any, fetchFromSource?: boolean) {
    try {
      const eventTypeIds = eventTypeParamIds
        ? eventTypeParamIds.map(e => eventTypeFixturesMapping[e] || e)
        : [];
      let pendingBets = await this.getPendingBets(userId);
      if (pendingBets.length === 0) return [];
      if (fetchFromSource)
        return pendingBets.map(bet => PendingUserOrderBetDto.mapPendingBetToBetOrder(bet));


      const bfAccount = pendingBets[0]?.BF_ACCOUNT;
      const sessionKeyResponse = await this.authBetfairService.getSessionKeyBfAccount(bfAccount);
      if (!sessionKeyResponse) {
        this.logger.error(`Error: Unable to get Betfair credentials for BF_ACCOUNT ${bfAccount}`, OrderService.name);
        return [];
      }
      const { token, app_key } = sessionKeyResponse;

      if (!bfAccount) {
        this.logger.error(`Error processing  user current order  bf account  not found bf account: ${bfAccount} `, OrderService.name);
        return [];
      }


      if (eventIds?.length > 0)
        pendingBets = pendingBets.filter(bet =>
          eventIds.includes(String(bet?.EVENT_ID)) || eventIds.includes(bet?.EVENT_ID)
        );

      if (marketIds?.length > 0)
        pendingBets = pendingBets.filter(bet =>
          marketIds.includes(String(bet?.MARKET_ID)) || marketIds.includes(bet?.MARKET_ID))


      if (eventTypeIds?.length > 0)
        pendingBets = pendingBets.filter(bet =>
          eventTypeIds.includes(String(bet?.SPORT_ID)) || eventTypeIds.includes(Number(bet?.SPORT_ID))
        );

      const betIds = pendingBets.map(bet => bet?.BF_BET_ID);

      const requestPayload = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + Operation.LIST_CURRENT_ORDERS,
        params: { betIds },
        id: generatePacketID(),
      };
      const orderResponse = await this.authBetfairService.makeRequest(
        exchangeUrl,
        JSON.stringify(requestPayload),
        token,
        app_key,
      );
      let currentOrders = (orderResponse?.data?.result?.currentOrders || []) as CurrentOrder[];

      currentOrders = currentOrders.sort((a, b) => new Date(b?.placedDate).getTime() - new Date(a?.placedDate).getTime());

      const currentOrdersWithMarket = await this.getCurentOrderFromBetfair(currentOrders, pendingBets, locale);

      const notFoundBets = currentOrders.length > 0
        ? pendingBets.filter(bet => !currentOrders.find(order => order.betId == bet.BF_BET_ID))
        : pendingBets;
      let notFoundBetsWithMarket = await this.mapCurentOrderFromDB(notFoundBets);

      return [...notFoundBetsWithMarket, ...currentOrdersWithMarket];
    } catch (error) {
      this.logger.error(`Error in getListCurrentOrdersForUser: ${error.message}`, OrderService.name);
      return [];
    }
  }


  private async getPendingBets(userId: string) {
    try {
      const userMarketResponse = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_pending/${userId}`);
      let userMarketData = (userMarketResponse?.data?.result || []) as PendingBet[];
      return userMarketData;
    } catch (error) {
      this.logger.error(`Error  get pending Bets from api service ${error.message}`, OrderService.name);
    }
  }

  private async getCurentOrderFromBetfair(currentOrders: CurrentOrder[], userBetsData: PendingBet[], locale: any) {
    return await Promise.all(currentOrders.map(async (order: CurrentOrder) => {
      //check  size match update
      const price_matched = userBetsData?.find(p => p.ID == order.customerOrderRef)?.PRICE_MATCHED;
      if ((price_matched == 0 || !price_matched) || (order.priceSize.size != order.sizeMatched &&
        price_matched != order?.priceSize?.price)) {
        this.updatePriceMatched(order.customerOrderRef, order.averagePriceMatched, order.sizeMatched,
          order.sizeVoided, order.sizeCancelled, order.sizeLapsed, order.sizeRemaining);
      }
      const markets = await this.marketCatalogService.getMarkets([order.marketId], locale) as [MarketCatalogue];
      if (markets?.length > 0) {
        const market = markets[0];
        return {
          marketName: market?.marketName,
          eventName: market?.event.name,
          competitionName: market?.competition?.name,
          runnerName: market?.runners?.find(runner => runner.selectionId == order.selectionId)?.runnerName,
          eventId: market?.event?.id,
          betSize: userBetsData?.find(o => o.BF_BET_ID == order.betId)?.SIZE,
          eventTypeId: market?.eventType?.id,
          bettingType: market?.description?.bettingType,
          potentialProfit: userBetsData?.find(o => o.BF_BET_ID == order.betId)?.POTENTIAL_PROFIT,
          potentialLoss: userBetsData?.find(o => o.BF_BET_ID == order.betId)?.POTENTIAL_LOSS,
          ...order
        };
      }
      return order;
    }));
  }

  private async mapCurentOrderFromDB(notFoundBets: PendingBet[]) {
    let notFoundBetsMarket = await Promise.all(
      notFoundBets?.map(async (notFoundBet) => {
        try {

          const market = await this.getMarketDetails(notFoundBet?.EVENT_ID, notFoundBet?.MARKET_ID)
          const selection = await this.geSelectionDetails(notFoundBet?.SELECTION_ID)
          if (!selection || !market) {
            this.logger.error(`Error processing  current order from DB, marketDetails not found for event id  ${notFoundBet?.EVENT_ID}  market  id ${notFoundBet?.MARKET_ID} ,selection  id ${notFoundBet?.SELECTION_ID}`, OrderService.name);
            return null;
          }

          return {
            marketName: market?.MARKET_NAME,
            eventName: market?.EVENT_NAME,
            competitionName: market?.COMPETITION_NAME,
            runnerName: selection?.SELECTION_NAME,
            eventId: notFoundBet?.EVENT_ID,
            betSize: notFoundBets?.find(o => o.BF_BET_ID === notFoundBet.BF_BET_ID)?.SIZE,
            betId: notFoundBet?.BF_BET_ID,
            marketId: notFoundBet?.MARKET_ID,
            selectionId: notFoundBet?.SELECTION_ID,
            eventTypeId: notFoundBet.SPORT_ID,
            bettingType: notFoundBets?.find(o => o.BF_BET_ID == notFoundBet.BF_BET_ID)?.BETTING_TYPE,
            potentialProfit: notFoundBets?.find(o => o.BF_BET_ID == notFoundBet.BF_BET_ID)?.POTENTIAL_PROFIT,
            potentialLoss: notFoundBets?.find(o => o.BF_BET_ID == notFoundBet.BF_BET_ID)?.POTENTIAL_LOSS,
            customerOrderRef: notFoundBet.ID,
            side: notFoundBet.SIDE,
            status: "PENDING",
          };
        } catch (error) {
          this.logger.error(`Error processing not found current order bet ID: ${notFoundBet?.BF_BET_ID}  ${error.message}`, OrderService.name);
          return null;
        }
      }) || []
    );
    return notFoundBetsMarket = notFoundBetsMarket.filter(bet => bet !== null);
  }

  private async updatePriceMatched(ID, PRICE_MATCHED, SIZE_MATCHED, SIZE_VOIDED, SIZE_CANCELLED, SIZE_LAPSED, SIZE_REMAINING) {
    try {
      return (await axios.post(`${process.env.API_SERVER_URL}/v1/api/bf_placebet/update_matched_price`,
        { ID, PRICE_MATCHED, SIZE_MATCHED, SIZE_VOIDED, SIZE_CANCELLED, SIZE_LAPSED, SIZE_REMAINING }))?.data;
      // console.log('price match update  of  place bet id:', ID, 'price', PRICE_MATCHED, respose?.result)
    } catch (error) {
      this.logger.error(`Error update size mached  price of  place bet :${ID},${PRICE_MATCHED} ${error.message}`, OrderService.name);
    }
  }

  async getListOfMarketBook(marketIds: string[]) {
    try {
      const authResponse = await this.authBetfairService.getBetfairAuthRedisToken()
      if (!authResponse) {
        this.logger.error(
          `Failed to retrieve Betfair API token. Betting API request cannot be made.`,
          MarketCatalogService.name
        )
        return []
      }



      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + Operation.LIST_MARKET_BOOK,
        params: {
          marketIds,
          priceProjection: {
            priceData: ["EX_ALL_OFFERS"],  // Request prices if needed
            exBestOffersOverrides: {},
            virtualise: true,
            rolloverStakes: false
          },
          orderProjection: "ALL",
          matchProjection: "ROLLED_UP_BY_PRICE",
          includeOverallPosition: true,
          includeRunners: true,
          includeEventTypes: true

        },
        id: generatePacketID(),
      }
      const { token, app_key } = authResponse;
      const response = await this.authBetfairService.makeRequest(
        exchangeUrl,
        JSON.stringify(def),
        token,
        app_key
      )
      return (response?.data?.result || []) as MarketBook[];

    } catch (error) {
      this.logger.error(`Error get List Of Market Book `, OrderService.name);
    }
  }


  private async getMarketDetails(eventId, marketId) {
    try {
      const marketDetails = (await axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/byEvent/${eventId?.toString()}/${marketId}`))?.data?.result;
      return (marketDetails?.length ? marketDetails[0] : null) as MarketDetails

    } catch (error) {
      this.logger.error(`Error get Market details `, OrderService.name);
    }
  }


  private async geSelectionDetails(selection_id) {
    try {
      const selectionDetails = (await axios.get(`${process.env.API_SERVER_URL}/v1/api/selection_details/bySelection/${selection_id?.toString()}`))?.data?.result;
      return (selectionDetails?.length ? selectionDetails[0] : null) as SelectionDetails

    } catch (error) {
      this.logger.error(`Error selection details  `, OrderService.name);
    }
  }




  async replceOrder(query: ReplaceOrderDto) {
    try {
      const { marketId, bf_username, betId, newPrice } = query
      const response = await this.authBetfairService.getSessionKeyBfAccount(bf_username);
      if (!response) {
        this.logger.error(
          `for  replceOrder, betfair credential not found  for user name:${bf_username}`,
          OrderService.name,
        );
        return null;
      }
      const { token, app_key } = response
      const params = {
        marketId,
        instructions: [
          {
            betId,
            newPrice
          }
        ],
      }

      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/replaceOrders' + Operation.REPLACE_ORDER,
        params: params,
        id: generatePacketID(),
      };

      const makeRequestResponse = await this.authBetfairService.makeRequest(
        exchangeUrl, JSON.stringify(def), token, app_key);
      return makeRequestResponse?.data?.result
    } catch (error) {
      this.logger.error(
        `Replace order ${error}`,
        OrderService.name,
      );
    }
  }


}
