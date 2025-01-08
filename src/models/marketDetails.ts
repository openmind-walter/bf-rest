export interface MarketDetails {
    EVENT_ID: string;
    EXTERNAL_MARKET_ID: string;
    MARKET_BETTING_TYPE: number
    ID: number;
    MARKET_NAME: string;
    EVENT_NAME: string;
    COMPETITION_NAME?: string;
    RACE_NAME?: string;
    VENUE?: string
}

export interface SelectionDetails {
    ID: number;
    SELECTION_NAME: string
}


