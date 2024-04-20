import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
} from 'class-validator';
import { MarketFilter, MarketProjection, MarketSort } from 'src/models';

export class GetMarketCatalogDto {
  @ApiProperty()
  @IsOptional()
  filter?: MarketFilter;

  @ApiProperty({ required: false })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMinSize(1)
  @IsOptional()
  marketProjection?: MarketProjection[];

  @ApiProperty({ required: false })
  @IsEnum(MarketSort)
  @IsOptional()
  sort?: MarketSort;

  @ApiProperty({ default: 100 })
  @IsNumber()
  maxResults: number = 100;

  static getMarketCatalogDtoInstance(
    filter,
    marketProjection,
    sort,
    maxResults,
  ): GetMarketCatalogDto {
    const getMarketCatalogDto = new GetMarketCatalogDto(); // Instantiate the class
    getMarketCatalogDto.filter = filter ? filter : null;
    getMarketCatalogDto.marketProjection = marketProjection;
    getMarketCatalogDto.sort = sort ? sort : null;
    getMarketCatalogDto.maxResults = maxResults;
    return getMarketCatalogDto;
  }
}
