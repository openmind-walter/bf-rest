import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
} from 'class-validator';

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

  @ApiPropertyOptional({
    type: String,
    description: `local must be one of the following values: ${configuration.betfair.localeSupported.join(', ')}`,
  })
  @IsOptional()
  @IsString()
  @IsIn(['en', 'da'], {
    message: 'local must be one of the following values: en, da',
  })
  local?: string;

  @ApiPropertyOptional({
    type: Date,
    description: 'Market Start Time To',
  })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  marketStartTimeTo?: Date;

  @ApiPropertyOptional({
    type: String,
    description: 'IDs of sports concatenated with comma',
    default: '1,2,4,7,4339',
  })
  @IsString()
  @IsNotEmpty()
  sportsId: string;
}
