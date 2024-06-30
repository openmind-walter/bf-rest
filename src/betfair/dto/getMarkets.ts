import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsNumber, Max, IsString, IsDate, IsIn } from 'class-validator';

import configuration from 'src/configuration';


export class GetSportsMatchOddsAndWinHighlightsQueryDto {
  @ApiPropertyOptional({
    type: Number,
    description: 'Maximum number of results to return',
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  @Max(1000, { message: 'maxResults must not exceed 1000' })
  maxResults?: number;

  @ApiPropertyOptional({ type: String, description: `local must be one of the following values: ${configuration.betfair.localeSupported.join(', ')}` })
   @IsOptional()
  @IsString()
  @IsIn(['en', 'da'], { message: 'local must be one of the following values: en, da' })
  local?: string;

  @ApiPropertyOptional({ type: String, description: 'Event Type ID' })
  @IsOptional()
  @IsString()
  eventTypeId?: string;

  @ApiPropertyOptional({
    type: Date,
    description: 'Market Start Time To',
  })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  marketStartTimeTo?: Date;
}
