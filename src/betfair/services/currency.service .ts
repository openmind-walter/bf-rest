import { Injectable, } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { CurrencyRate } from 'src/models';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';


@Injectable()
export class CurrencyService {
  sessionKey:string
  appKey:string
  src_currency:string
  constructor(private logger: LoggerService,   private authBetfairService: AuthBetfairService ) { }

    /**
   * Retrieves currency rate for the given target currency.
   * @param sessionKeyParm - Session key.
   * @param appsKeyParm - Application key.
   * @param targetCurrency - Target currency code.
   * @returns CurrencyRate object or null if failed.
   */
  async getCurrencyRate( targetCurrency: string): Promise<CurrencyRate | null> {
    try {

      const response = await this.authBetfairService.getBetfairAuthRedisToken();
      const { token,app_key ,src_currency } = response
      this.sessionKey =  token,
      this.appKey = app_key;
      this.src_currency=src_currency;
      if (!response) {
        this.logger.error(
          `get currency rate Api request  token  not provided`,
          CurrencyService.name,
        );
        return null
      }

      const currencyRes = await this.listCurrencyRates();
      if (currencyRes) return currencyRes?.data?.result?.find(p => p.currencyCode == targetCurrency)
        else{ this.logger.error(`betfair currency  list []: `, CurrencyService.name);  
      }  
      return null;
    } catch (err) {
      this.logger.error(`Get currency rate : ${err}`, CurrencyService.name);
      return null;
    }
  }


  async getCurrencies( ) {
    try {
      const response = await this.authBetfairService.getBetfairAuthRedisToken();
      const { token,app_key ,src_currency } = response
      this.sessionKey =  token,
      this.appKey = app_key;
      this.src_currency=src_currency;
      if (!response) {
        this.logger.error(
          `get currencies  Api request  token  not provided`,
          CurrencyService.name,
        );
        return null
      }

      const currencyRes= await this.listCurrencyRates();
      if(currencyRes?.data?.result)
      {
        return {
          src_currency,
          currencies:currencyRes?.data?.result 
        }

      }
    
      return null;
    } catch (err) {
      this.logger.error(`Get currency rate : ${err}`, CurrencyService.name);
      return null;
    }
  }


   /**
   * Lists currency rates.
   * @returns Axios response.
   */
  private async listCurrencyRates() {
    try {
      return await this.accountApi("listCurrencyRates", {
        "fromCurrency": configuration.betfair.fromCurrency,
      });
      
    } catch (err) {
      this.logger.error(`list currency rates : ${err}`, CurrencyService.name);
      return null;
    }
  }

   /**
   * Calls Betfair account API.
   * @param method - Method to call.
   * @param params - Parameters for the method.
   * @returns Axios response.
   */
  private accountApi(method: string, params: any) {
    var def = {
      "jsonrpc": "2.0",
      "method": "AccountAPING/v1.0/" + method,
      "params": params,
      "id": generatePacketID()
    };
    return this.authBetfairService.makeRequest(configuration.betfair.ACCOUNT_URLS.accounts, 
      JSON.stringify(def), this.sessionKey ,this.appKey);
  }

}
