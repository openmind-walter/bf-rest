import { IsString, IsNotEmpty } from 'class-validator';


export class GetSettledOrderDto {
  @IsString()
  @IsNotEmpty()
  betIds: string;

  @IsString()
  @IsNotEmpty()
  customerOrderRefs: string;

  @IsString()
  @IsNotEmpty()
  bf_username: string;
}