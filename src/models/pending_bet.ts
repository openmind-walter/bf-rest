import { Side } from "./marketBook";

export class PendingBet {
    ID: string;
    BF_BET_ID: string;
    BF_ACCOUNT: string;
    EVENT_ID: string;
    SPORT_ID: number;
    MARKET_ID: string;
    SIZE: number;
    PRICE_MATCHED?: number;
    POTENTIAL_PROFIT?: number;
    SIZE_MATCHED: number;
    POTENTIAL_LOSS?: number;
    SELECTION_ID?: number;
    SIDE: Side;
    STATUS: string;
    SIZE_REMAINING?: number;
    PROVIDER: string;
    PRICE: number;
    BETTING_TYPE: string;
    SERVICE_ID: string;
    PROVIDER_ID: string;
    F_ODDS: number;
    PLACED_ON: string;
    MATCHED_ON?: string;
    HANDICAP?: number;
    SIZE_LAPSED?: number;
    PERSISTENCE_TYPE?: string;
    NORMALIZED_PRICE: number;
    USER_ID?: string;
    DEST_SIZE:number;
    BF_SIZE:number; 
    STAKE_REMAINING:number;
    STAKE_MATCHED:number

    static mapPendingBets(bets: any[]): PendingBet[] {
        if (!bets || bets?.length == 0) return [];

        return bets.map((bet): PendingBet => {
            const pendingBet = new PendingBet();
            pendingBet.ID = bet.ID;
            pendingBet.BF_BET_ID = bet.BF_BET_ID;
            pendingBet.BF_ACCOUNT = bet.BF_ACCOUNT;
            pendingBet.EVENT_ID = bet.EVENT_ID;
            pendingBet.SPORT_ID = bet?.SPORT_ID ? Number(bet.SPORT_ID) : 0;
            pendingBet.MARKET_ID = bet.MARKET_ID;
            pendingBet.SIZE = bet?.SIZE ? Number(bet.SIZE) : 0;
            pendingBet.PRICE_MATCHED = bet?.PRICE_MATCHED ? Number(bet.PRICE_MATCHED) : 0;
            pendingBet.POTENTIAL_PROFIT = bet?.POTENTIAL_PROFIT ? Number(bet.POTENTIAL_PROFIT) : 0;
            pendingBet.SIZE_MATCHED = bet?.SIZE_MATCHED ? Number(bet.SIZE_MATCHED) : 0;
            pendingBet.POTENTIAL_LOSS = bet?.POTENTIAL_LOSS ? Number(bet.POTENTIAL_LOSS) : 0;
            pendingBet.SELECTION_ID = bet?.SELECTION_ID
            pendingBet.SIDE = bet.SIDE as Side;
            pendingBet.STATUS = bet.STATUS;
            pendingBet.SIZE_REMAINING = bet?.SIZE_REMAINING ? Number(bet.SIZE_REMAINING) : 0;
            pendingBet.PROVIDER = bet.PROVIDER;
            pendingBet.PRICE = bet?.PRICE ? Number(bet.PRICE) : 0;
            pendingBet.BETTING_TYPE = bet.BETTING_TYPE;
            pendingBet.SERVICE_ID = bet.SERVICE_ID;
            pendingBet.PROVIDER_ID = bet.PROVIDER_ID;
            pendingBet.F_ODDS = bet?.F_ODDS ? Number(bet.F_ODDS) : 0
            pendingBet.PLACED_ON = bet.PLACED_ON;
            pendingBet.MATCHED_ON = bet?.MATCHED_ON;
            pendingBet.HANDICAP = bet?.HANDICAP ? Number(bet.HANDICAP) : 0;
            pendingBet.SIZE_LAPSED = bet?.SIZE_LAPSED ? Number(bet.SIZE_LAPSED) : 0;
            pendingBet.PERSISTENCE_TYPE = bet.PERSISTENCE_TYPE;
            pendingBet.NORMALIZED_PRICE = bet?.NORMALIZED_PRICE ? Number(bet.NORMALIZED_PRICE) : 0;
            pendingBet.BF_SIZE = bet?.BF_SIZE ? Number(bet.BF_SIZE) : 0;
            pendingBet.DEST_SIZE = bet?.DEST_SIZE ? Number(bet.DEST_SIZE) : 0;
            pendingBet.NORMALIZED_PRICE = bet?.NORMALIZED_PRICE ? Number(bet.NORMALIZED_PRICE) : 0;
            pendingBet.STAKE_REMAINING = bet?.STAKE_REMAINING ? Number(bet.STAKE_REMAINING) : 0;
            pendingBet.STAKE_MATCHED = bet?.STAKE_MATCHED ? Number(bet.STAKE_MATCHED) : 0;
            return pendingBet;
        });
    }
}
