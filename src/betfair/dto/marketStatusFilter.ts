import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {

  IsIn,
  IsOptional,
} from 'class-validator';
import configuration from 'src/configuration';


export class MarketStatusFilter{
    
      @ApiPropertyOptional({ type: String, description: 'Local' })
      @IsOptional()
      @IsIn(configuration.betfair.localeSupported, { message: `local must be one of the following values: ${configuration.betfair.localeSupported}` })
      local?:string;
    
      @ApiProperty({ type: String, description: 'market Id or  ids' })
       ids: string;
}