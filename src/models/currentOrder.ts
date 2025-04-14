export class CurrentOrder {
  betId: string;
  marketId: string;
  selectionId: number;
  handicap: number;
  priceSize: {
    price: number;
    size: number;
  };
  bspLiability: number;
  side: string;
  status: string;
  persistenceType: string;
  orderType: string;
  placedDate: string;
  matchedDate: string;
  averagePriceMatched: number;
  sizeMatched: number;
  sizeRemaining: number;
  sizeLapsed: number;
  sizeCancelled: number;
  sizeVoided: number;
  regulatorCode: string;
  customerOrderRef: string;
  potentialProfit: number;
  potentialLoss: number;
}
