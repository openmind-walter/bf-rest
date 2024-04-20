import { Injectable } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import {
  Operation,
  isCacheable
} from 'src/models';
import { RedisService } from 'src/redis/redis.service';
import { GetMarketCatalogDto } from '../dto/getMarketCatalog';
import { BetfairService } from './betfair.service';

@Injectable()
export class MarketCatalogService {
  constructor(
    private betfairService: BetfairService,
    private redisService: RedisService,
    private logger: LoggerService,
  ) {
    // const f = GetMarketCatalogDto.getMarketCatalogDtoInstace(
    //   {},
    //   [MarketProjection.RUNNER_METADATA],
    //   MarketSort.MAXIMUM_AVAILABLE,
    //   50,
    // );

    // this.listMarketCatalog(f).then((res) => console.log(res));

    // this.betfairService
    //   .apiFilter(Operation.LIST_EVENTS, {})
    //   .then((res) => console.log(res.data.result));
  }

  /**
   * Retrieves the market catalog using the provided DTO parameters.
   *
   * @param dto The DTO containing the parameters for listing market catalog.
   * @returns The result of listing market catalog.
   */
  async listMarketCatalog(dto: GetMarketCatalogDto) {
    try {
      const { filter, marketProjection, sort, maxResults } = dto;

      // Generate cache key
      const key = {
        filter,
        marketProjection,
        operation: Operation.LIST_MARKET_CATALOGUE,
      };

      // Check if operation is cacheable and retrieve from cache if available
      if (isCacheable(Operation.LIST_MARKET_CATALOGUE)) {
        const cached = await this.redisService.getBf(key);
        if (cached) return cached;
      }

      // Retrieve market catalog from Betfair service
      const res = await this.betfairService.bettingApi(
        Operation.LIST_MARKET_CATALOGUE,
        {
          filter,
          marketProjection,
          sort,
          maxResults,
          // "locale": this.locale
        },
      );
      // Cache the result if available
      if (res.data?.result)
        await this.redisService.seteBf(key, res.data?.result);

      return res.data?.result;
    } catch (error) {
      this.logger.error(
        `Error get   list Market Catalog : ${error}`,
        BetfairService.name,
      );
    }
  }

  /**
   * Retrieves the market catalogue for a specific market ID.
   *
   * @param marketId The ID of the market.
   * @param locale Optional. The locale of the market.
   * @returns The market catalogue for the specified market ID.
   */
  async getMarketCatalogue(marketId: string, locale?: string) {
    try {
      // to do
    } catch (error) {
      this.logger.error(
        `Error get  Market Catalog : ${error}`,
        BetfairService.name,
      );
    }
  }
}
