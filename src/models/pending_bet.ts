import { Side } from "./marketBook";

export class PendingBet {
    ID: string;
    BF_BET_ID: string;
    BF_ACCOUNT: string;
    EVENT_ID: string;
    SPORT_ID: number;
    MARKET_ID: string;
    SIZE: number;
    PRICE_MATCHED: number;
    POTENTIAL_PROFIT: number;
    POTENTIAL_LOSS: number;
    selection_id: number
    side: Side;
}
