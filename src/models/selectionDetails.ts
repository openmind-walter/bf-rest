export class SelectionDetails {
  ID?: number; // BIGSERIAL
  EXTERNAL_SELECTION_ID: number; // bigint NOT NULL
  SELECTION_NAME: string; // character varying(255) NOT NULL DEFAULT ''
}

export class MarketSelection {
  MARKET_DETAILS_ID: number; // bigint NOT NULL
  SELECTION_DETAILS_ID: number; // bigint NOT NULL
  HANDICAP: number; // numeric(6,2) NOT NULL DEFAULT 0.0
}

