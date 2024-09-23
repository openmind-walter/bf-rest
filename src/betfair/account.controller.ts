import { Controller, Get } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ApiMessage, ApiResponseDto } from 'src/common'
import { AuthBetfairService } from './services/auth.betfair.service'
import { OrderService } from './services/order.service'

@ApiTags('Account')
@Controller('account')
export class AccountController {
  constructor(
    private authBetfairService: AuthBetfairService,
    private orderService: OrderService
  ) {}

  @Get('funds-quote-type')
  async getAccountFundsQuote() {
    try {
      const response = await this.orderService.getAccountFundsQuote()
      return new ApiResponseDto(
        response ? ApiMessage.SUCCESS : 'account fund  quote not found',
        response
      )
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }

  @Get('funds-bf-type')
  async getAccountFundsBF() {
    try {
      const response = await this.orderService.getAccountFundsBF()
      return new ApiResponseDto(
        response ? ApiMessage.SUCCESS : 'account fund not found',
        response
      )
    } catch (err) {
      return new ApiResponseDto(ApiMessage.ERROR, 'Something went wrong')
    }
  }
}
