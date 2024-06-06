import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import { CachedKeys } from 'src/utlities/memcachedKeys';
import { BetfairAuth } from '../../models/bfApiTypes';
import { RedisService } from '../../redis/redis.service';
import { BetfairCredDto } from '../dto/betfairCred';
import { GetBetfairAuthDto } from '../dto/getBetfairAuth';


@Injectable()
export class AuthBetfairService {

  constructor(
    private redisService: RedisService,
    private logger: LoggerService,
  ) {
  }

  /**
   * Logs in to Betfair and sets the session token in Redis.
   *
   * @param callback Optional callback function to be called after successful login.

   */
  private async login(callback: (getBetfairTokenDto: GetBetfairAuthDto) => void, betfairCred: BetfairCredDto) {
    try {
      const session = new Betfair.BetfairSession(betfairCred.APP_KEY);
      session.login(betfairCred.USERNAME, betfairCred.PASSWORD, async (err, response: BetfairAuth) => {
        if (response) {
          await this.setBetfairAuthRedis(response, betfairCred.USERNAME, betfairCred.APP_KEY);
          if (callback) callback({ bf_username: betfairCred.USERNAME, token: response.sessionKey, app_key: betfairCred.APP_KEY });
        } else if (err) {
          this.logger.error(`Error BETFAIR login: ${err}`, AuthBetfairService.name);
          callback(null);
        }
      });
    } catch (err) {
      this.logger.error(`Error betfair login: ${err}`, AuthBetfairService.name);
      callback(null);
    }
  }

  /**
   * Retrieves Betfair authentication token from Redis.
   *
   * @returns Promise that resolves to Betfair authentication token.
   */
  async getBetfairAuthRedisToken(): Promise<GetBetfairAuthDto | null> {
    try {
      let auth = null;
      const betfairCreds = await this.getBetfairCreds();
      for (const betfairCred of betfairCreds) {   
        auth = await this.redisService.getBfAuth(CachedKeys.getBetfairSessionTokenCacheKey(betfairCred.USERNAME));
        if (auth) break;
      }
      if (!auth){
        for (const betfairCred of betfairCreds) {
          auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
            this.login((sessionKey) => resolve(sessionKey), betfairCred);
          });
          if (auth) break;
        }
      }
      return auth; // return token if found, otherwise null
    } catch (err) {
      this.logger.error(`Error getting betfairAuthRedis token: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Sets Betfair authentication information in Redis.
   *
   * @param response Betfair authentication response containing the session token.
   * @param id Identifier for the Betfair authentication information.
   * @param appKey Betfair application key.
   * @returns Promise that resolves to string if the session token is successfully set in Redis.
   */
  async setBetfairAuthRedis(response: BetfairAuth, bf_username: string, app_key): Promise<string> {

  
    return await this.redisService.setBfAuth(
      CachedKeys.getBetfairSessionTokenCacheKey(bf_username),
        Number(process.env.BF_TOKEN_TTL)||432000,
      { bf_username: bf_username, token: response.responseBody.token, app_key }
    );
  }

  /**
   * Retrieves Betfair credentials from the server.
   *
   * @returns Promise that resolves to an array of Betfair credentials.
   */
  private async getBetfairCreds(): Promise<BetfairCredDto[]> {
    try {
      // return  [
      //   {
      //       USERNAME: 'BFGBP1002',
      // PASSWORD: 'Grey74@fire#',
      //   APP_KEY: 'tXHRtAnahkXCLgB2',
      //    COUNTRY: 'UK',
      //     LANG: 'en',
      //    CREATED_ON: new Date(),
      //    ACCOUNT_TYPE:'bf',
      //    CURRENCY:'o',
      //    ID:11,
      //    IS_ACTIVE:true,
      //    IS_SELF_FUNDED:false,
      //   }
      // ]
     const response = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account`);
     return response?.data?.result ? (response?.data.result  as BetfairCredDto[]).filter(b=>b.IS_ACTIVE==true): null;
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, AuthBetfairService.name);
      return [];
    }
  }

  /**
   * Retrieves specific Betfair credential from the server.
   *
   * @param bf_username  Betfair credential ID.
   * @returns Promise that resolves to a Betfair credential or null if not found.
   */
  private async getBetfairCred(bf_username): Promise<BetfairCredDto | null> {
    try {
      const response = await axios.get(`${process.env.API_SERVER_URL}/bf_account/${bf_username}`);
      return response?.data?.result ? response?.data.result[0] : null;
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, AuthBetfairService.name);
      return null;
    }
  }


  /**
* Clears the session token for a given Betfair ID from the cache.
* @param {string} bf_username - The Betfair ID for which the session token needs to be cleared.
* @returns {boolean} - Returns true if the session token is successfully cleared, otherwise false.
*/
  async clearSessionToken(bf_username) {
    try {
      return (await this.redisService.del(CachedKeys.getBetfairSessionTokenCacheKey(bf_username))) == 1 ? true : false;
    } catch (err) {
      this.logger.error(`Error getting betfairAuthRedisKey: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Retrieves the session token from Redis.
   * If the token is not found, performs login and retries.
   *
   * @param  bf_username  Optional Betfair ID to specify which Betfair account to retrieve session token for.
   * @returns Promise that resolves to the session token or null if not found.
   */
  async getSessionKey(bf_username?: string): Promise<GetBetfairAuthDto | null> {
    try {
      if (!bf_username) return await this.getBetfairAuthRedisToken();
      const sessionToken = await this.redisService.getBfAuth(CachedKeys.getBetfairSessionTokenCacheKey(bf_username));
      if (sessionToken) return sessionToken;
      const bf_cred = await this.getBetfairCred(bf_username)
      if (!bf_cred || !bf_cred?.IS_ACTIVE) return null;
      return new Promise<GetBetfairAuthDto | null>((resolve) => {
        this.login((sessionKey) => resolve(sessionKey), bf_cred);
      });
    } catch (err) {
      this.logger.error(`Error getting session key: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
 * Retrieves session tokens for all Betfair credentials auth.
 * @returns {Promise<GetBetfairAuthDto[]>} A promise that resolves with an array of session tokens for all Betfair credentials.
 * @throws {InternalServerErrorException} Throws an error if there's an issue retrieving the tokens.
 */
  async getAllBetfairToken() {
    try {
      const betfairCreds = await this.getBetfairCreds();
      return await Promise.all(betfairCreds.map(async (bf_cred) => {
        const sessionToken = await this.redisService.getBfAuth(CachedKeys.getBetfairSessionTokenCacheKey(bf_cred.USERNAME));
        if (sessionToken){
          return sessionToken as GetBetfairAuthDto};
        const sessionLoginToken = new Promise<GetBetfairAuthDto | null>((resolve) => {
          this.login((sessionKey) => resolve(sessionKey), bf_cred);
        });
        if (!sessionLoginToken) return { bf_username: bf_cred.USERNAME, appKey: bf_cred.APP_KEY, token: null }
        else return sessionLoginToken;
      }))

    } catch (err) {
      this.logger.error(`Error get all betfair token with bf_usernames: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }



  /**
 * Makes a POST request to the specified URL with the provided data and headers.
 * 
 * @param {string} url - The URL to which the request is made.
 * @param {string} def - The JSON string representing the data to be sent in the request body.
 * @param {string} sessionKey - The session key for authentication with the Betfair API.
 * @param {string} appKey - The application key for accessing the Betfair API.
 * @returns {Promise} - The Axios promise representing the HTTP request.
 * @throws {InternalServerErrorException} - Throws an error if the request fails.
 */
 makeRequest(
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
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }

}
