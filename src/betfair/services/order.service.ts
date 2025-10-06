import { Inject, Injectable } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { BetStatus, MarketBettingType, MarketCatalogue, Operation } from 'src/models';
import { CurrentOrder } from 'src/models/currentOrder';
import { PendingBet } from 'src/models/pending_bet';
import { CachedKeys, generatePacketID, getHandicapValuesByBettingType, getRunnerNameByMarketName } from 'src/utlities';
import { eventTypeFixturesMapping } from 'src/utlities/navaigation';
import { AuthBetfairService } from './auth.betfair.service';
import { MarketCatalogService } from './market.catalog.service';
import { MarketBook } from 'src/models/marketBook';
import { ReplaceOrderDto } from '../dto/replaceOrder';
import { PendingUserOrderBetDto } from '../dto/PendingUserDBOrderBetDto';

import { SelectionDetails } from 'src/models/selectionDetails';
import { MarketDetails } from 'src/models/marketDetails';
import { mapPendingBetsToCurrentOrders, mapPendingBetsToCurrentOrdersFromCatalogue, mapToOrderMarketDto, OrderMarket, OrderMarketDto } from 'src/models/orderMarket';
import { RedisMultiService } from 'src/redis/redis.multi.service';


const { exchangeUrl } = configuration.betfair;
@Injectable()
export class OrderService {

  constructor(
    @Inject('AXIOS_POOL_INSTANCE') private readonly axios: AxiosInstance,
    private logger: LoggerService, private authBetfairService: AuthBetfairService,
    private marketCatalogService: MarketCatalogService,
    private redisMultiService: RedisMultiService
  ) { }
  async getSettledOrder(
    betIds: string[],
    customerOrderRefs: string[],
    bf_username: string,
    betStatus: BetStatus
  ) {
    try {
      const response = await this.authBetfairService.getSessionKeyBfAccount(bf_username);
      if (!response) {
        this.logger.error(
          `Get Settled order Betfair credential not found for username: ${bf_username}`,
          OrderService.name
        );
        return null;
      }

      const { token, app_key } = response;
      const MAX_IDS_PER_REQUEST = 500;

      // Ensure that betIds and customerOrderRefs are paired
      if (betIds.length !== customerOrderRefs.length) {
        this.logger.error(
          `Mismatch: betIds (${betIds.length}) and customerOrderRefs (${customerOrderRefs.length}) must have the same length`,
          OrderService.name
        );
        return [];
      }

      // Create pairs of { betId, customerOrderRef }
      const pairedData = betIds.map((betId, index) => ({
        betId,
        customerOrderRef: customerOrderRefs[index],
      }));


      const chunkArray = (arr: typeof pairedData, chunkSize: number) => {
        return arr.reduce((acc, _, index) =>
          index % chunkSize === 0 ? [...acc, arr.slice(index, index + chunkSize)] : acc, []
        );
      };

      const chunks = chunkArray(pairedData, MAX_IDS_PER_REQUEST);
      let allSettledOrders: any[] = [];

      for (const chunk of chunks) {
        const params = {
          betStatus,
          betIds: chunk.map(item => item.betId),
          customerOrderRefs: chunk.map(item => item.customerOrderRef),
          settledDateRange: {}
        };

        const def = {
          jsonrpc: '2.0',
          method: 'SportsAPING/v1.0/' + Operation.LIST_CLEARED_ORDERS,
          params,
          id: generatePacketID(),
        };

        const data = await this.authBetfairService.makeRequest(
          exchangeUrl,
          JSON.stringify(def),
          token,
          app_key
        );

        const clearedOrders = data?.data?.result?.clearedOrders || [];
        allSettledOrders = allSettledOrders.concat(clearedOrders);
      }

      return allSettledOrders;
    } catch (error) {
      this.logger.error(`Get Settled order error: ${error.message}`, OrderService.name);
      return [];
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


  async getListCurrentOrdersForUser(userId: string, eventIds?: string[], marketIds?: string[], eventTypeParamIds?: string[], locale?: any,
    fetchFromSource?: boolean, pendingBet?: PendingBet) {
    try {
      const eventTypeIds = eventTypeParamIds
        ? eventTypeParamIds.map(e => eventTypeFixturesMapping[e] || e)
        : [];
      let pendingBets = pendingBet ? [pendingBet] : await this.getPendingBets(userId);
      if (pendingBets?.length == 0 || !pendingBets) return [];
      if (fetchFromSource)
        return pendingBets.map(bet => PendingUserOrderBetDto.mapPendingBetToBetOrder(bet));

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
      if (pendingBets.length == 0) return []

      //matched Current Orders
      const matchedOrders = pendingBets.filter(o => Number(o.PRICE_MATCHED) > 0 || Number(o?.SIZE_LAPSED) > 0);
      const mathedOrderMarkets = await this.getOrderMarkets(matchedOrders.map(o => o.MARKET_ID));
      const matchedCurrentOrders = mapPendingBetsToCurrentOrders(matchedOrders, mathedOrderMarkets) || [];
      const notFoundmatchedOrders = (matchedOrders ?? []).filter(order =>
        !(mathedOrderMarkets ?? []).some(market => market.marketId == order.MARKET_ID)
      );
      if (notFoundmatchedOrders?.length > 0) {
        const markets = await this.marketCatalogService.getMarkets(
          notFoundmatchedOrders.map(o => o.MARKET_ID));
        const additionalMissedMatchedOrders = mapPendingBetsToCurrentOrdersFromCatalogue(
          notFoundmatchedOrders,
          markets
        );
        matchedCurrentOrders.push(...additionalMissedMatchedOrders);
      }
      //unMatched Current Orders
      const unmached_bets = await this.processUnmatchedPlaceBet(pendingBets, locale);

    
      const allOrders = [...unmached_bets, ...matchedCurrentOrders].sort(
        (a, b) => new Date(b?.placedDate).getTime() - new Date(a?.placedDate).getTime()
      );
      // Keep the first occurrence of each betId — unmatched bets are prioritized
      const uniqueOrders = allOrders.filter(
        (order, index, self) => index === self.findIndex(o => o.betId === order.betId)
      );

      return uniqueOrders;
    } catch (error) {
      this.logger.error(`Error in getListCurrentOrdersForUser: ${error.message}`, OrderService.name);
      return [];
    }
  }

  private async processUnmatchedPlaceBet(pendingBets: PendingBet[], locale: any) {
    const unMatchedCurrentOrders: PendingBet[] = pendingBets.filter(o => Number(o?.PRICE_MATCHED) == 0 || Number(o?.SIZE_REMAINING) > 0);
    // pendingBets.filter(o => {
    //   const sizeMatched = Number(o?.SIZE_MATCHED) || 0;
    //   const sizeVoided = Number((o as any)?.SIZE_VOIDED) || 0;
    //   const sizeCancelled = Number((o as any)?.SIZE_CANCELLED) || 0;
    //   const sizeLapsed = Number(o?.SIZE_LAPSED) || 0;
    //   const sizeRemaining = Number(o?.SIZE_REMAINING) || 0;
    //   const bfSize = Number(o?.SIZE) || 0;
    //   const sumSizes = sizeMatched + sizeVoided + sizeCancelled + sizeLapsed + sizeRemaining;
    //   return (
    //     sumSizes !== bfSize &&
    //     Math.round(sizeMatched * 100) / 100 !== Math.round(bfSize * 100) / 100
    //   );
    // });
    // 

    if (unMatchedCurrentOrders?.length == 0) return [];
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
    // const cachedUnmachedBets = await this.getUnMatchedBetFromCatche(unMatchedCurrentOrders);
    // const notFoundUnmatchedBetsFromCache = cachedUnmachedBets?.length > 0 && unMatchedCurrentOrders.length > 0
    //   ? unMatchedCurrentOrders?.filter(bet => !cachedUnmachedBets?.find(order => order.betId == bet.BF_BET_ID))
    //   : unMatchedCurrentOrders;
    const currentOrdersUnMatched = await this.getCurrentOrderFromBetfair(unMatchedCurrentOrders, token, app_key);
    if (currentOrdersUnMatched?.length > 0) await this.checKSizeChangeOfBets(currentOrdersUnMatched, unMatchedCurrentOrders);
    const currentOrdersWithMarkets = await this.getCurentOrderMapWithMarket(currentOrdersUnMatched, pendingBets, locale);
    // if (currentOrdersWithMarkets && currentOrdersWithMarkets?.length > 0) await this.catcheBfUnMatchedBets(currentOrdersWithMarkets);
    const notFoundUnmatchedBets = currentOrdersUnMatched?.length > 0 && unMatchedCurrentOrders.length > 0
      ? unMatchedCurrentOrders?.filter(bet => !currentOrdersUnMatched?.find(order => order.betId == bet.BF_BET_ID))
      : unMatchedCurrentOrders;

    await Promise.all(notFoundUnmatchedBets.map(bet => {
      this.logger.info(`unmatched bet not from BF, to be  laspased id: ${bet.ID}, bf-bet-id: ${bet.BF_BET_ID} `, OrderService.name);

      // return this.updatePlaceBetSize(bet.ID, bet.PRICE_MATCHED, bet.SIZE_MATCHED, 0, 0, bet.BF_SIZE, bet.SIZE_REMAINING)
      return
    }));

    const notFoundBetsOrderMarkets = notFoundUnmatchedBets.length > 0 ? await this.getOrderMarkets(notFoundUnmatchedBets.map(o => o.MARKET_ID)) : [];
    const notFoundBetsOrders = mapPendingBetsToCurrentOrders(notFoundUnmatchedBets, notFoundBetsOrderMarkets) || [];
    //  ...(cachedUnmachedBets?.length ? cachedUnmachedBets : [])
    const unmached_bets = [...currentOrdersWithMarkets, ...notFoundBetsOrders];
    return unmached_bets;
  }



  async checKSizeChangeOfBets(BfBets: CurrentOrder[], bets: PendingBet[]) {
    if (BfBets?.length == 0 || bets?.length == 0) return;
    await Promise.all(
      BfBets.map(async (bet) => {
        const userBet = bets?.find(o => o.ID == bet.customerOrderRef)
        if (userBet) {
          const sizeMatched = Number(userBet?.SIZE_MATCHED) || 0;
          const sizeVoided = Number((userBet as any)?.SIZE_VOIDED) || 0;
          const sizeCancelled = Number((userBet as any)?.SIZE_CANCELLED) || 0;
          const sizeLapsed = Number(userBet?.SIZE_LAPSED) || 0;
          const sizeRemaining = Number(userBet?.SIZE_REMAINING) || 0;
          if ((sizeMatched != bet.sizeMatched) || sizeLapsed != bet.sizeLapsed
            || sizeRemaining != bet.sizeRemaining || sizeCancelled != bet.sizeCancelled || sizeVoided != bet.sizeVoided
          ) {
            return await this.updatePlaceBetSize(userBet.ID, bet.averagePriceMatched, bet.sizeMatched, bet.sizeVoided, bet.sizeCancelled, bet.sizeLapsed, bet.sizeRemaining);
          }
        }
      }
      ))
  }

  private getUnMatchedBetFromCatche(unMatchedCurrentOrders: PendingBet[]): Promise<Partial<CurrentOrder>[]> {
    const fields = unMatchedCurrentOrders.map(bet =>
      CachedKeys.getUnmachedBet(bet.ID, bet.BF_BET_ID)
    );

    return this.redisMultiService.hmgetValid(
      configuration.redis.bfHashMapKey,
      fields,
      configuration.redis.client.clientFrontEnd
    );

  }


  private async catcheBfUnMatchedBets(currentOrdersUnMatchedes: CurrentOrder[]) {
    await Promise.all(
      currentOrdersUnMatchedes.map(bet =>
        this.redisMultiService.hsetWithExpire(
          configuration.redis.bfHashMapKey,
          CachedKeys.getUnmachedBet(bet.customerOrderRef, bet.betId),
          bet,
          configuration.betfair.unmatchedBetTtl,
          configuration.redis.client.clientFrontEnd
        )
      )
    );
  }

  private async getCurrentOrderFromBetfair(pendingBets: PendingBet[], token: string, app_key: string) {
    if (pendingBets?.length == 0) return [];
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
      app_key
    );
    return (orderResponse?.data?.result?.currentOrders || []) as CurrentOrder[];


  }

  private async getPendingBets(userId: string) {
    const url = `${process.env.API_SERVER_URL}/v1/api/bf_placebet/user_pending/BF/${userId}`
    try {
      const userMarketResponse = await axios.get(url);
      let userMarketData = PendingBet.mapPendingBets((userMarketResponse?.data?.result || []) as PendingBet[]);
      return userMarketData;
    } catch (error) {
      this.logger.error(`Error  get pending Bets from api service url: ${url}, ${error.message}`, OrderService.name);
    }
  }

  private async getCurentOrderMapWithMarket(currentOrders: CurrentOrder[], userBetsData: PendingBet[], locale: any) {

    const notFoundMarketOrders: CurrentOrder[] = [];
    const orderWithMarket = (await Promise.all(currentOrders.map(async (order: CurrentOrder) => {

      const markets = await this.marketCatalogService.getMarkets([order.marketId], locale) as [MarketCatalogue];
      if (markets?.length > 0) {
        const market = markets[0];
        const userBet = userBetsData?.find(o => o.BF_BET_ID == order.betId)
        const selectionName = market?.runners?.find(runner => runner.selectionId == order.selectionId)?.runnerName;
        return {
          marketName: market?.marketName,
          eventName: market?.event.name,
          competitionName: market?.competition?.name,
          runnerName: getRunnerNameByMarketName(market?.marketName, market?.description?.bettingType, selectionName, userBet?.HANDICAP),
          eventId: market?.event?.id,
          betSize: userBet?.SIZE,
          eventTypeId: market?.eventType?.id,
          bettingType: market?.description?.bettingType,
          descriptionPrefix: "",
          potentialProfit: userBet?.POTENTIAL_PROFIT,
          potentialLoss: userBet?.POTENTIAL_LOSS,
          provider: userBet?.PROVIDER,
          serviceId: userBet?.SERVICE_ID ?? '0',
          providerId: userBet?.PROVIDER_ID ?? '0',
          fOdds: userBet?.F_ODDS,
          handicapValues: getHandicapValuesByBettingType(market?.description?.bettingType, userBet?.HANDICAP),
          dfOdds: (
            (userBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_SINGLE_LINE ||
              userBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_DOUBLE_LINE
            )
            || userBet.BETTING_TYPE == MarketBettingType.ODDS) ? (userBet.SIZE_MATCHED > 0 ? order.averagePriceMatched : order.priceSize.price) : userBet?.F_ODDS,
          ...order,
          stakeMatched: userBet.BF_SIZE != 0 ?
            (userBet?.SIZE_MATCHED * userBet.DEST_SIZE / userBet.BF_SIZE) : 0,
          handicap: userBet?.HANDICAP,
        };
      }
      else {
        notFoundMarketOrders.push(order);
        return null;
      }
    }))).filter(order => order !== null);

    if (notFoundMarketOrders.length > 0)
      console.log("not found market for orders", notFoundMarketOrders.map(o => o.marketId).join(','))
    return orderWithMarket;
  }

  private async mapCurentOrderFromDB(notFoundBets: PendingBet[]) {
    const notFoundBetsMarkets = await Promise.all(
      notFoundBets?.map(async (bet) => {
        try {
          const market = await this.getMarketDetails(bet?.EVENT_ID, bet?.MARKET_ID)
          const selection = await this.geSelectionDetails(bet?.SELECTION_ID)
          if (!selection || !market) {
            this.logger.error(`Error processing  current order from DB, marketDetails not found for event id  ${bet?.EVENT_ID}  market  id ${bet?.MARKET_ID} ,selection  id ${bet?.SELECTION_ID}`, OrderService.name);
            return null;
          }
          return {
            ...PendingUserOrderBetDto.mapPendingBetToBetOrder(bet),
            descriptionPrefix: "",
            status: "PENDING",
            marketName: market?.MARKET_NAME,
            eventName: market?.EVENT_NAME,
            competitionName: market?.COMPETITION_NAME,
            runnerName: selection?.SELECTION_NAME,
          };
        } catch (error) {
          this.logger.error(`Error processing PENDING settle current order bet ID: ${bet?.BF_BET_ID}  ${error.message}`, OrderService.name);
          return null;
        }
      }) || []
    );
    return notFoundBetsMarkets?.filter(bet => bet !== null);
  }

  private async updatePlaceBetSize(ID, PRICE_MATCHED, SIZE_MATCHED, SIZE_VOIDED, SIZE_CANCELLED, SIZE_LAPSED, SIZE_REMAINING) {
    try {
      console.log('update size mached  of  place bet id:', ID, 'size matched', SIZE_MATCHED, 'SIZE_VOIDED', SIZE_VOIDED, 'SIZE_CANCELLED', SIZE_CANCELLED, 'SIZE_LAPSED', SIZE_LAPSED, 'SIZE_REMAINING', SIZE_REMAINING);
      return (await this.axios.post(`${process.env.API_SERVER_URL}/v1/api/bf_placebet/update_matched_price`,
        { ID, PRICE_MATCHED, SIZE_MATCHED, SIZE_VOIDED, SIZE_CANCELLED, SIZE_LAPSED, SIZE_REMAINING }))?.data;
      // console.log('price match update  of  place bet id:', ID, 'price', PRICE_MATCHED, respose?.result)
    } catch (error) {
      this.logger.error(`Error update size mached  price of  place bet :${ID},  ${error.message}`, OrderService.name);
    }
  }

  async getListOfMarketBook(marketIds: string[], bestPricesDepth?: number) {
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
            priceData: ["EX_BEST_OFFERS", "EX_TRADED"],
            exBestOffersOverrides: bestPricesDepth ? {
              bestPricesDepth: 1,
            } : {},
            virtualise: true,
            rolloverStakes: false
          },
          orderProjection: "ALL",
          matchProjection: "ROLLED_UP_BY_PRICE",
          includeRunners: true,
          includeEventTypes: true
        },
        id: generatePacketID(),
      };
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
      const marketDetails = (await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/market_details/byEvent/${eventId?.toString()}/${marketId}`))?.data?.result;
      return (marketDetails?.length ? marketDetails[0] : null) as MarketDetails

    } catch (error) {
      this.logger.error(`Error get Market details `, OrderService.name);
    }
  }


  private async geSelectionDetails(selection_id) {
    try {
      const selectionDetails = (await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/selection_details/bySelection/${selection_id?.toString()}`))?.data?.result;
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


  async getOrderMarkets(marketIds: string[]): Promise<OrderMarketDto[]> {
    const uniqueMarketIds = [...new Set(marketIds.filter(Boolean))];
    if (uniqueMarketIds?.length === 0) return [];
    const MARKET_IDS = uniqueMarketIds.join(",");
    const url = `${process.env.API_SERVER_URL}/v1/api/get_market`;
    try {
      const marketResponse = await axios.post(url, { MARKET_IDS });
      if (marketResponse?.data.status != 'ok') {
        this.logger.error(` market  not found for markets: ${MARKET_IDS}, ${marketResponse}`, OrderService.name);
        return [];
      }
      const orderMarkets = marketResponse?.data?.result as OrderMarket[]
      return mapToOrderMarketDto(orderMarkets);
    } catch (error) {
      this.logger.error(`Error get  order's   market from api service url: ${url}, ${error.message}`, OrderService.name);
      return [];
    }
  }




}


