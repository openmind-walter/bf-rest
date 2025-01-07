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


  async getlistCurrentOrderOfUser(userId: string, eventIds?, marketIds?, eventTypeParmsIds?, locale?, getFromSource?) {
    try {
      const eventTypeIds = eventTypeParmsIds
        ? eventTypeParmsIds?.map(e => eventTypeFixturesMapping[e] || e)
        : [];
      const userMarketResponse = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_pending/${userId}`);
      let userMarketData = (userMarketResponse?.data?.result || []) as PendingBet[];
      if (userMarketData.length === 0) return [];
      if (getFromSource == true) {
        return userMarketData.map(bet => {
          return {
            id: bet.ID,
            bfBetId: bet.BF_BET_ID,
            market_id: bet.MARKET_ID,
            selection_id: bet.SELECTION_ID,
            side: bet.SIDE,
            size: bet.SIZE,
            price: bet.PRICE,
            averagePriceMatched: bet.PRICE_MATCHED,
            status: bet.STATUS,
            betting_type: bet.BETTING_TYPE,
            potentialProfit: bet.POTENTIAL_PROFIT,
            potentialLoss: bet.POTENTIAL_LOSS,
            provider: bet.PROVIDER,
            sizeMatched: bet.SIZE_MATCHED,
            sizeRemaining: bet.SIZE_REMAINING
          }
        })
      }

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

      if (!bfAccount) return [];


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
      let currentOrders = (orderResponse?.data?.result?.currentOrders || []) as CurrentOrder[];
      if (currentOrders.length === 0) return [];
      currentOrders = currentOrders.sort((a, b) => new Date(b?.placedDate).getTime() - new Date(a?.placedDate).getTime())
      const currentOrdersWithMarket = await Promise.all(currentOrders.map(async (order: CurrentOrder) => {
        //check  size match update
        const price_matched = userMarketData?.find(p => p.ID == order.customerOrderRef)?.PRICE_MATCHED
        if ((price_matched == 0 || !price_matched) || (order.priceSize.size != order.sizeMatched &&
          price_matched != order?.priceSize?.price)) {
          this.updatePriceMatched(order.customerOrderRef, order.averagePriceMatched, order.sizeMatched,
            order.sizeVoided, order.sizeCancelled, order.sizeLapsed, order.sizeRemaining)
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
            betSize: userMarketData?.find(o => o.BF_BET_ID == order.betId)?.SIZE,
            eventTypeId: market?.eventType?.id,
            bettingType: market?.description?.bettingType,
            potentialProfit: userMarketData?.find(o => o.BF_BET_ID == order.betId)?.POTENTIAL_PROFIT,
            potentialLoss: userMarketData?.find(o => o.BF_BET_ID == order.betId)?.POTENTIAL_LOSS,
            ...order
          };
        }
        return order;
      }));
      //bets on the current order
      const notFoundBets = userMarketData?.filter(bet => !currentOrders.find(cu => cu.betId == bet.BF_BET_ID));
      let notFoundBetsMarket = await Promise.all(
        notFoundBets?.map(async (notFoundBet) => {
          try {
            const markets = await this.marketCatalogService.getMarkets([notFoundBet.MARKET_ID], locale) as MarketCatalogue[];
            if (!markets || markets?.length == 0) return null;
            const market = markets[0];
            return {
              marketName: market?.marketName,
              eventName: market?.event?.name,
              competitionName: market?.competition?.name,
              runnerName: market?.runners?.find(runner => runner.selectionId === notFoundBet?.SELECTION_ID)?.runnerName,
              eventId: market?.event?.id,
              betSize: userMarketData?.find(o => o.BF_BET_ID === notFoundBet.BF_BET_ID)?.SIZE,
              betId: notFoundBet?.BF_BET_ID,
              marketId: notFoundBet?.MARKET_ID,
              selectionId: notFoundBet?.SELECTION_ID,
              eventTypeId: market?.eventType?.id,
              bettingType: market?.description?.bettingType,
              potentialProfit: userMarketData?.find(o => o.BF_BET_ID === notFoundBet.BF_BET_ID)?.POTENTIAL_PROFIT,
              potentialLoss: userMarketData?.find(o => o.BF_BET_ID === notFoundBet.BF_BET_ID)?.POTENTIAL_LOSS,
              customerOrderRef: notFoundBet.ID,
              side: notFoundBet.SIDE,
              status: "PENDING",
            };
          } catch (error) {
            this.logger.error(`Error processing bet ID: ${notFoundBet?.BF_BET_ID}  ${error.message}`, OrderService.name);
            return null;
          }
        }) || []
      );
      // Filter out any null or undefined results
      notFoundBetsMarket = notFoundBetsMarket.filter(bet => bet !== null);
      return [...currentOrdersWithMarket, ...notFoundBetsMarket]
    } catch (error) {
      this.logger.error(`Error in get list Current Order Of User: ${error.message}`, OrderService.name);
      return [];
    }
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
