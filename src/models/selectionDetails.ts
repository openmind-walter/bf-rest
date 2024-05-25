export class SelectionDetails {
  id?: number; // BIGSERIAL
  external_selection_id: number; // bigint NOT NULL
  selection_name: string; // character varying(255) NOT NULL DEFAULT ''
}

export class MarketSelection {
  market_details_id: number; // bigint NOT NULL
  selection_details_id: number; // bigint NOT NULL
  handicap: number; // numeric(6,2) NOT NULL DEFAULT 0.0
}

