import { Injectable, } from '@nestjs/common';
import { LoggerService } from 'src/common/logger.service';
import configuration from 'src/configuration';
import { CurrencyRate } from 'src/models';
import { generatePacketID, getUniqueFromStringList } from 'src/utlities';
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
      const  src_currencies: string[] = [];
      const currenciesList: any[] = [];
      let exchangeData = null;
    
      const response = await this.authBetfairService.getBetfairAuthRedisToken();
      if (!response) {
        this.logger.error('Get currencies API request token not provided', CurrencyService.name);
        return [];
      }
    
      const { token, app_key, src_currency } = response;
      this.sessionKey = token;
      this.appKey = app_key;
      this.src_currency = src_currency;
    
      const currencyRes = await this.listCurrencyRates();
      if (currencyRes?.data) {
        exchangeData = {
          src_currency: configuration.betfair.fromCurrency,
          currencies: currencyRes.data.result,
        };
        currenciesList.push(exchangeData);
      } else {
        return [];
      }
      const bfAccounts= await this.authBetfairService.getAllBetfairAccountToken();
     if( bfAccounts?.length>0)   bfAccounts.map(bf=>src_currencies.push(bf?.dist_currency))
      const currencies_unique=getUniqueFromStringList(src_currencies)?.filter(cu=>cu!=configuration.betfair.fromCurrency);
    const bfCurruencies=  currencies_unique.map( src_currency=>   this.calculateExchangeRates(exchangeData,src_currency))  

   return  [...currenciesList,...bfCurruencies]
    } catch (err) {
      this.logger.error(`Get currency rate : ${err}`, CurrencyService.name);
      return [];
    }
  }


   /**
   * Lists currency rates.
   * @returns Axios response.
   */
  private async listCurrencyRates() {
    try {
      return await this.accountApi("listCurrencyRates", {
        "fromCurrency":configuration.betfair.fromCurrency,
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



  private calculateExchangeRates(exchangeData,srcCurrencyCode) {
    // Find the rate of the new source currency
    const sourceCurrency = exchangeData.currencies.find(c => c.currencyCode === srcCurrencyCode);
  
    if (!sourceCurrency) {
      return `Currency code ${srcCurrencyCode} not found.`;
    }
  
    const srcCurrencyRate = sourceCurrency.rate;
  
    // Recalculate all currencies based on the new source currency rate
    const recalculatedCurrencies = exchangeData.currencies.map(c => ({
      currencyCode: c.currencyCode,
      rate: c.rate / srcCurrencyRate
    }));
  
    return {
      src_currency: srcCurrencyCode,
      currencies: recalculatedCurrencies
    };
  }

}
