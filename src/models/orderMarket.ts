import { json } from "stream/consumers";
import { CurrentOrder } from "./currentOrder";
import { PendingBet } from "./pending_bet";
import { getHandicapValuesByBettingType, getRunnerNameByMarketName } from "src/utlities";
import { MarketBettingType, MarketCatalogue } from "./bfApiTypes";


export interface OrderMarket {
    COMPETITIONNAME: string;
    DESCRIPTION: {
        bettingType: string;
        marketType: string;
    };
    EVENTNAME: string;
    EVENTTYPE: {
        id: number;
        name: string;
    };
    MARKETID: string;
    MARKETNAME: string;
    MARKETSTARTTIME: string;
    PARENTEVENTNAME: string;
    RUNNERS: Runner[];
    VENUE: string;
}

interface Runner {
    handicap: number;
    metadata: Record<string, unknown>;
    runnerName: string;
    selectionId: number;
    sortPriority: number;
}

export interface OrderMarketDto {

    marketId: string;
    marketName: string;
    marketStartTime: string;
    parentEventName: string;
    runners: Runner[];
    venue: string;
    competitionName: string;
    description: {
        bettingType: string;
        marketType: string;
    };
    eventName: string;
    eventType: {
        id: number;
        name: string;
    };

}

interface Runner {
    handicap: number;
    metadata: Record<string, unknown>;
    runnerName: string;
    selectionId: number;
    sortPriority: number;
}

export const mapToOrderMarketDto = (data: OrderMarket[]): OrderMarketDto[] => {
    return data.map(event => ({
        competitionName: event.COMPETITIONNAME,
        description: {
            bettingType: event.DESCRIPTION.bettingType,
            marketType: event.DESCRIPTION.marketType,
        },
        eventName: event.EVENTNAME,
        eventType: {
            id: event.EVENTTYPE.id,
            name: event.EVENTTYPE.name,
        },
        marketId: event.MARKETID,
        marketName: event.MARKETNAME,
        marketStartTime: event.MARKETSTARTTIME,
        parentEventName: event.PARENTEVENTNAME,
        runners: event.RUNNERS.map((runner: { [key: string]: any }) => ({
            handicap: runner.handicap,
            metadata: runner.metadata,
            runnerName: runner.runnerName,
            selectionId: runner.selectionId,
            sortPriority: runner.sortPriority,
        })),
        venue: event.VENUE,
    }));
};



export function mapPendingBetsToCurrentOrders(pendingBets: PendingBet[], orderMarkets: OrderMarketDto[]): Partial<CurrentOrder[]> {
    if (pendingBets?.length == 0 || orderMarkets?.length == 0) {
        return [];
    }

    return pendingBets
        .map(pendingBet => {
            const orderMarket = orderMarkets?.find(om => om.marketId == pendingBet.MARKET_ID);
            const runner = orderMarket?.runners?.find(r => r.selectionId == pendingBet.SELECTION_ID);
            if (!orderMarket || !runner) {
                return null;
            }

            return {
                marketName: orderMarket.marketName,
                eventName: orderMarket.eventName,
                competitionName: orderMarket?.competitionName,
                runnerName: getRunnerNameByMarketName(orderMarket.marketName, pendingBet.BETTING_TYPE, runner.runnerName, pendingBet?.HANDICAP),
                eventId: pendingBet.EVENT_ID,
                betSize: pendingBet.SIZE.toString(),
                eventTypeId: pendingBet.SPORT_ID.toString(),
                bettingType: pendingBet.BETTING_TYPE,
                descriptionPrefix: "",
                potentialProfit: pendingBet.POTENTIAL_PROFIT,
                potentialLoss: pendingBet.POTENTIAL_LOSS,
                provider: pendingBet.PROVIDER,
                serviceId: pendingBet.SERVICE_ID,
                providerId: pendingBet.PROVIDER_ID,
                fOdds: pendingBet?.F_ODDS,
                dfOdds:
                    ((pendingBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_SINGLE_LINE ||
                        pendingBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_DOUBLE_LINE
                    )
                        || pendingBet.BETTING_TYPE == MarketBettingType.ODDS)
                        ? (pendingBet.PRICE) : pendingBet?.F_ODDS,
                stakeMatched: pendingBet.BF_SIZE != 0 ?
                    (pendingBet?.SIZE_MATCHED * pendingBet.DEST_SIZE / pendingBet.BF_SIZE) : 0,
                betId: pendingBet.BF_BET_ID,
                marketId: pendingBet.MARKET_ID,
                selectionId: pendingBet.SELECTION_ID,
                handicap: pendingBet.HANDICAP,
                handicapValues: getHandicapValuesByBettingType(pendingBet.BETTING_TYPE, pendingBet?.HANDICAP),
                priceSize: {
                    price: pendingBet.NORMALIZED_PRICE,
                    size: pendingBet.SIZE
                },
                bspLiability: 0,
                side: pendingBet.SIDE,
                persistenceType: pendingBet?.PERSISTENCE_TYPE,
                orderType: "LIMIT",
                placedDate: pendingBet?.PLACED_ON,
                averagePriceMatched: pendingBet.BETTING_TYPE == MarketBettingType.LINE ? pendingBet.PRICE : pendingBet?.NORMALIZED_PRICE,
                sizeMatched: pendingBet?.SIZE_MATCHED,
                sizeRemaining: pendingBet?.SIZE_REMAINING ?? 0,
                sizeLapsed: pendingBet?.SIZE_LAPSED ?? 0,
                sizeCancelled: 0,
                sizeVoided: 0,
                regulatorCode: "MALTA LOTTERIES AND GAMBLING AUTHORITY",
                customerOrderRef: pendingBet.ID,
                matchedDate: pendingBet?.PRICE_MATCHED > 0 ? pendingBet?.MATCHED_ON ?? pendingBet?.PLACED_ON : '',
                status: pendingBet?.PRICE_MATCHED > 0 ? "EXECUTION_COMPLETE" : "EXECUTABLE",
            };
        })
        .filter(order => order !== null);
}





export function mapPendingBetsToCurrentOrdersFromCatalogue(pendingBets: PendingBet[], orderMarkets: MarketCatalogue[]): Partial<CurrentOrder[]> {
    if (pendingBets?.length == 0 || orderMarkets?.length == 0) {
        return [];
    }

    return pendingBets
        .map(pendingBet => {
            const orderMarket = orderMarkets?.find(om => om.marketId == pendingBet.MARKET_ID);
            const runner = orderMarket?.runners?.find(r => r.selectionId == pendingBet.SELECTION_ID);
            if (!orderMarket || !runner) {
                return null;
            }

            return {
                marketName: orderMarket?.marketName,
                eventName: orderMarket?.event?.name,
                competitionName: orderMarket?.competition?.name,
                runnerName: getRunnerNameByMarketName(orderMarket.marketName, pendingBet.BETTING_TYPE, runner.runnerName, pendingBet?.HANDICAP),
                eventId: pendingBet.EVENT_ID,
                betSize: pendingBet.SIZE.toString(),
                eventTypeId: pendingBet.SPORT_ID.toString(),
                bettingType: pendingBet.BETTING_TYPE,
                descriptionPrefix: "",
                potentialProfit: pendingBet.POTENTIAL_PROFIT,
                potentialLoss: pendingBet.POTENTIAL_LOSS,
                provider: pendingBet.PROVIDER,
                serviceId: pendingBet.SERVICE_ID,
                providerId: pendingBet.PROVIDER_ID,
                fOdds: pendingBet?.F_ODDS,
                dfOdds:
                    ((pendingBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_SINGLE_LINE ||
                        pendingBet.BETTING_TYPE == MarketBettingType.ASIAN_HANDICAP_DOUBLE_LINE
                    )
                        || pendingBet.BETTING_TYPE == MarketBettingType.ODDS)
                        ? (pendingBet.PRICE) : pendingBet?.F_ODDS,
                stakeMatched: pendingBet.BF_SIZE != 0 ?
                    (pendingBet?.SIZE_MATCHED * pendingBet.DEST_SIZE / pendingBet.BF_SIZE) : 0,
                betId: pendingBet.BF_BET_ID,
                marketId: pendingBet.MARKET_ID,
                selectionId: pendingBet.SELECTION_ID,
                handicap: pendingBet.HANDICAP,
                handicapValues: getHandicapValuesByBettingType(pendingBet.BETTING_TYPE, pendingBet?.HANDICAP),
                priceSize: {
                    price: pendingBet.NORMALIZED_PRICE,
                    size: pendingBet.SIZE
                },
                bspLiability: 0,
                side: pendingBet.SIDE,
                persistenceType: pendingBet?.PERSISTENCE_TYPE,
                orderType: "LIMIT",
                placedDate: pendingBet?.PLACED_ON,
                averagePriceMatched: pendingBet.BETTING_TYPE == MarketBettingType.LINE ? pendingBet.PRICE : pendingBet?.NORMALIZED_PRICE,
                sizeMatched: pendingBet?.SIZE_MATCHED,
                sizeRemaining: pendingBet?.SIZE_REMAINING ?? 0,
                sizeLapsed: pendingBet?.SIZE_LAPSED ?? 0,
                sizeCancelled: 0,
                sizeVoided: 0,
                regulatorCode: "MALTA LOTTERIES AND GAMBLING AUTHORITY",
                customerOrderRef: pendingBet.ID,
                matchedDate: pendingBet?.PRICE_MATCHED > 0 ? pendingBet?.MATCHED_ON ?? pendingBet?.PLACED_ON : '',
                status: pendingBet?.PRICE_MATCHED > 0 ? "EXECUTION_COMPLETE" : "EXECUTABLE",
            };
        })
        .filter(order => order !== null);
}


