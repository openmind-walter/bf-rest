import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import configuration from 'src/configuration';
import {
  MarketFilter,
  Operation
} from 'src/models';
import { RedisService } from 'src/redis/redis.service';
import { generatePacketID } from 'src/utlities';
import { AuthBetfairService } from './auth.betfair.service';

const { exchangeUrl } = configuration.betfair;

@Injectable()
export class BetfairService {
  appKey = '';
  constructor(
    private authBetfairService: AuthBetfairService,
    private redisService: RedisService,
    private conifgService: ConfigService,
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
    const sessionKey = await this.authBetfairService.getSessionKey();
    const def = {
      jsonrpc: '2.0',
      method: 'SportsAPING/v1.0/' + method,
      params: params,
      id: generatePacketID(),
    };
    return this.makeRequest(
      exchangeUrl,
      JSON.stringify(def),
      sessionKey,
      this.appKey,
    );
  }

  private makeRequest(url: string, def: string, sessionKey: string, appKey: string) {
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
  }

  async apiFilter(method: Operation, filter: MarketFilter) {
    const sessionKey = await this.authBetfairService.getSessionKey();
    return this.bettingApi(
      method,
      {
        filter: filter,
        // locale: this.locale,
      }
    );
  }


}
