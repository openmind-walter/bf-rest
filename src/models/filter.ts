type MarketDetails = {
    sportId: number;
    groupId?: number;
    eventId: number;
    marketId: number;
  };
  
  type Repository = {
    findActiveIds: (ids: number[], status: boolean | string[]) => Promise<number[]>;
  };
  
  class MarketService {
    private sportRepository: Repository;
    private groupRepository: Repository;
    private eventRepository: Repository;
    private marketRepository: Repository;
  
    constructor(
      sportRepository: Repository,
      groupRepository: Repository,
      eventRepository: Repository,
      marketRepository: Repository
    ) {
      this.sportRepository = sportRepository;
      this.groupRepository = groupRepository;
      this.eventRepository = eventRepository;
      this.marketRepository = marketRepository;
    }
  
    async filterInactiveEntries(details: MarketDetails[]): Promise<MarketDetails[]> {
      const sportIds: number[] = [];
      const groupIds: number[] = [];
      const eventIds: number[] = [];
      const marketIds: number[] = [];
  
      details.forEach(detailsInfo => {
        sportIds.push(detailsInfo.sportId);
        if (detailsInfo.groupId !== undefined) {
          groupIds.push(detailsInfo.groupId);
        }
        eventIds.push(detailsInfo.eventId);
        marketIds.push(detailsInfo.marketId);
      });
  
      return this.filterEntries(details, sportIds, groupIds, eventIds, marketIds);
    }
  
    private async filterEntries(
      details: MarketDetails[],
      sportIds: number[],
      groupIds: number[],
      eventIds: number[],
      marketIds: number[]
    ): Promise<MarketDetails[]> {
      const activeSports = await this.sportRepository.findActiveIds(sportIds, true);
      const activeGroups = await this.groupRepository.findActiveIds(groupIds, true);
      const activeEvents = await this.eventRepository.findActiveIds(eventIds, "ACTIVE");
      const activeMarkets = await this.marketRepository.findActiveIds(marketIds, ["READY_FOR_SETTLEMENT_STATES"]);
  
      return this.filter(details, activeSports, activeGroups, activeEvents, activeMarkets);
    }
  
    private filter(
      details: MarketDetails[],
      sportIds: number[],
      groupIds: number[],
      eventIds: number[],
      marketIds: number[]
    ): MarketDetails[] {
      return details.filter(marketDetails => {
        const isRequiredEntriesActive =
          sportIds.includes(marketDetails.sportId) &&
          eventIds.includes(marketDetails.eventId) &&
          marketIds.includes(marketDetails.marketId);
  
        if (marketDetails.groupId !== undefined) {
          return isRequiredEntriesActive && groupIds.includes(marketDetails.groupId);
        }
        return isRequiredEntriesActive;
      });
    }
  }
  
  // Example usage:
  // Assuming you have repository instances `sportRepo`, `groupRepo`, `eventRepo`, and `marketRepo` implemented
  
  const sportRepo: Repository = {
    findActiveIds: async (ids, status) => {
      // Implement the logic to fetch active ids based on the status
      return ids; // This is just a placeholder, replace with actual logic
    }
  };
  
  const groupRepo: Repository = {
    findActiveIds: async (ids, status) => {
      return ids;
    }
  };
  
  const eventRepo: Repository = {
    findActiveIds: async (ids, status) => {
      return ids;
    }
  };
  
  const marketRepo: Repository = {
    findActiveIds: async (ids, status) => {
      return ids;
    }
  };
  
  const marketService = new MarketService(sportRepo, groupRepo, eventRepo, marketRepo);
  
  const details: MarketDetails[] = [
    { sportId: 1, groupId: 1, eventId: 1, marketId: 1 },
    { sportId: 2, eventId: 2, marketId: 2 }
  ];
  
  marketService.filterInactiveEntries(details).then(filteredDetails => {
    console.log(filteredDetails);
  });
  