import { Body, Controller, Post, ValidationPipe } from '@nestjs/common';
import { GetMarketCatalog } from './dto/getMarketCatalog';
import { MarketCatalogService } from './services/market-catalog.service';

@Controller('market-catalog')
export class BetfairController {
  constructor(private marketCatalogService: MarketCatalogService) { }

  @Post()
  async getMarketCatalogList(@Body(ValidationPipe) dto: GetMarketCatalog) {
    return await this.marketCatalogService.listMarketCatalog(dto)
  }

}
