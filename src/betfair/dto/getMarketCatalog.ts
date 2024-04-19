import { ApiProperty } from "@nestjs/swagger";
import { ArrayMinSize, ArrayNotEmpty, IsArray, IsEnum, IsNotEmpty, IsNumber } from "class-validator";
import { MarketFilter, MarketProjection, MarketSort } from "src/models";

export class GetMarketCatalog {

  @ApiProperty()
  @IsNotEmpty()
  filter: MarketFilter;

  @ApiProperty()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMinSize(1)
  marketProjection: MarketProjection[];

  @ApiProperty()
  @IsEnum(MarketSort)
  sort: MarketSort;

  @ApiProperty()
  @IsNumber()
  maxResults: number;
}
