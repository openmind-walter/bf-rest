import { ApiProperty } from "@nestjs/swagger";
import { ArrayMinSize, ArrayNotEmpty, IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional } from "class-validator";
import { MarketFilter, MarketProjection, MarketSort } from "src/models";

export class GetMarketCatalogDto {

  @ApiProperty()
  @IsNotEmpty()
  filter: MarketFilter;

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
}
