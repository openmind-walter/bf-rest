import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import { MarketFilter, Operation } from 'src/models';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';

const { exchangeUrl } = configuration.betfair;

@Injectable()
export class BetfairService {
  appKey = '';
  constructor(
    private authBetfairService: AuthBetfairService,
    private conifgService: ConfigService,
    private logger: LoggerService,
  ) {
    this.appKey = this.conifgService.get('BETFAIR_APPKEY');
  }

  /**
   * Sends a request to the Betfair Betting API.
   * @param method The method to call in the API (e.g., 'listEventTypes', 'listMarketCatalogue').
   * @param params The parameters to include in the request body.
   * @param sessionKey The session key obtained from authentication.
   * @param appKey The application key obtained from configuration.
   * @returns A Promise that resolves with the response from the API.
   */
  async bettingApi(method: string, params: any) {
    try {

      const response= await this.authBetfairService.getBetfairAuthRedisToken();
        if(!response) return
      const  {token,appKey} =response
      const def = {
        jsonrpc: '2.0',
        method: 'SportsAPING/v1.0/' + method,
        params: params,
        id: generatePacketID(),
      };
      return this.makeRequest(
        exchangeUrl,
        JSON.stringify(def),
        token,
        appKey,
      );
    } catch (err) {
      this.logger.error(
        `Error get  SportsAPING   bettingApi : ${err}`,
        BetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }

  private makeRequest(
    url: string,
    def: string,
    sessionKey: string,
    appKey: string,
  ) {
    try {
      const formData = def;
      return axios({
        method: 'post',
        url: url,
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'content-length': formData.length,
          'x-authentication': sessionKey,
          'x-application': appKey,
        },
        data: formData,
      });
    } catch (err) {
      this.logger.error(
        `Errormake request  to betfair api : ${err}`,
        BetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }

  async apiFilter(method: Operation, filter: MarketFilter) {
    return this.bettingApi(method, {
      filter: filter,
      // locale: this.locale,
    });
  }
}
