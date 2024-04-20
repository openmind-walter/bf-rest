import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional } from 'class-validator';
import { MarketTimeRange } from 'src/models';

export class GetMarketsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  marketStartTime?: MarketTimeRange;

  @ApiProperty({ default: 100 })
  @IsNumber()
  maxResults: number = 100;
}
