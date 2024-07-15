import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ required: false })
  @IsOptional()
  @ApiPropertyOptional({
    example: { marketIds: ['1.227793858'], maxResults: 1 },
    description: 'Market filter',
  })
  filter?: MarketFilter;

  @ApiPropertyOptional({
    enum: MarketProjection,
    isArray: true,
    description: 'Market projections',
  })
  @ApiProperty({
    enum: MarketProjection,
    isArray: true,
    description: 'Market projections',
    type: 'enum',
    example: [
      'COMPETITION',
      'EVENT',
      'EVENT_TYPE',
      'MARKET_START_TIME',
      'MARKET_DESCRIPTION',
      'RUNNER_DESCRIPTION',
      'RUNNER_METADATA',
    ],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMinSize(1)
  @IsOptional()
  marketProjection?: MarketProjection[];

  @ApiProperty({ required: false, enum: MarketSort })
  @IsEnum(MarketSort)
  @IsOptional()
  sort?: MarketSort;

  @ApiProperty({ default: 1 })
  @IsNumber()
  @IsOptional()
  maxResults: number = 100;

  static getMarketCatalogDtoInstance(
    filter:MarketFilter,
    marketProjection,
    sort,
    maxResults:number=100,
  ): GetMarketCatalogDto {
    const getMarketCatalogDto = new GetMarketCatalogDto(); // Instantiate the class
    getMarketCatalogDto.filter = filter ? {...filter ,marketCountries:['AU']}: {marketCountries:['AU']};
    getMarketCatalogDto.marketProjection = marketProjection;
      if(sort) getMarketCatalogDto.sort = sort ;
    getMarketCatalogDto.maxResults = maxResults;
    return getMarketCatalogDto;
  }
}
