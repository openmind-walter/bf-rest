
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';




export enum Side {
    BACK = "BACK",
    LAY = "LAY"
}


export enum MarketStatus {
    INACTIVE = 'INACTIVE',
    OPEN = 'OPEN',
    SUSPENDED = 'SUSPENDED',
    CLOSED = 'CLOSED'
}

export enum RunnerStatus {
    ACTIVE = 'ACTIVE',
    WINNER = 'WINNER',
    LOSER = 'LOSER',
    REMOVED_VACANT = 'REMOVED_VACANT',
    REMOVED = 'REMOVED',
    HIDDEN = 'HIDDEN'
}



export class Runner {
    selectionId: number;
    handicap: number;
    status: string;
    totalMatched: number;
}

export class MarketBook {
    marketId: string;
    isMarketDataDelayed: boolean;
    status: MarketStatus;
    betDelay: number;
    bspReconciled: boolean;
    complete: boolean;
    inplay: boolean;
    numberOfWinners: number;
    numberOfRunners: number;
    numberOfActiveRunners: number;
    totalMatched: number;
    totalAvailable: number;
    crossMatching: boolean;
    runnersVoidable: boolean;
    version: number;
    runners: Runner[];
}

export class SelectionProfit {
    runnerId: number;
    backLiability: number;
    layLiability: number;
    backProfit: number;
    layProfit: number;
    profitIfWins: number;
    profitIfLoses: number;
    handicap: number
}















