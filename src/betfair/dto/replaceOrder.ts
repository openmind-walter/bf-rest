import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ReplaceOrderDto {
    @ApiProperty({
        description: 'The ID of the market where the order exists.'
    })
    @IsNotEmpty()
    @IsString()
    marketId: string;

    @ApiProperty({
        description: 'The new price to replace the order with.',
    })
    @IsNotEmpty()
    newPrice: number;

    @ApiProperty({
        description: 'The ID of the bet to be replaced.',

    })
    @IsNotEmpty()
    betId: string;

    @ApiProperty({
        description: 'Betfair username associated with the order.',
    })
    @IsNotEmpty()
    @IsString()
    bf_username: string;
}
