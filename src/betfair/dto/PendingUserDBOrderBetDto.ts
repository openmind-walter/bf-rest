import { PendingBet } from "src/models/pending_bet";



export class PendingUserOrderBetDto {
    id: string;
    bfBetId: string;
    marketId: string;
    selectionId: number;
    side: string;
    size: number;
    price: number;
    averagePriceMatched: number;
    status: string;
    bettingType: string;
    potentialProfit: number;
    potentialLoss: number;
    provider: string;
    sizeMatched: number;
    sizeRemaining: number;
    customerOrderRef: string;
    betId: string;
    betSize: number;
    serviceId?: string;
    providerId?: string;
    fOdds?: number;
    dfOdds?: number;
    handicap?: number;
    constructor(init?: Partial<PendingUserOrderBetDto>) {
        Object.assign(this, init);
    }

    static mapPendingBetToBetOrder(bet: PendingBet): PendingUserOrderBetDto {

        return new PendingUserOrderBetDto({
            id: bet.ID,
            bfBetId: bet.BF_BET_ID,
            marketId: bet.MARKET_ID,
            selectionId: bet.SELECTION_ID,
            side: bet.SIDE,
            size: bet.SIZE,
            price: bet.PRICE,
            averagePriceMatched: bet.PRICE_MATCHED,
            status: bet.STATUS,
            bettingType: bet.BETTING_TYPE,
            potentialProfit: bet.POTENTIAL_PROFIT,
            potentialLoss: bet.POTENTIAL_LOSS,
            provider: bet.PROVIDER,
            sizeMatched: bet.SIZE_MATCHED,
            sizeRemaining: bet.SIZE_REMAINING,
            customerOrderRef: bet.ID,
            betSize: bet.SIZE,
            betId: bet.BF_BET_ID,
            serviceId: bet?.SERVICE_ID ?? '0',
            providerId: bet?.PROVIDER_ID ?? '0',
            fOdds: bet?.F_ODDS,
            handicap: bet?.HANDICAP,
            dfOdds: (bet.BETTING_TYPE?.includes('ASIAN') || bet.BETTING_TYPE == 'ODDS') ? (bet.SIZE_MATCHED > 0 ? bet.PRICE_MATCHED : bet.PRICE) : bet?.F_ODDS
        });
    }
}