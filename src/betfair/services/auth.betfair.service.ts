import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { CachedKeys } from 'src/utlities/memcachedKeys';
import { BetfairAuth } from '../../models/bfApiTypes';
import { BetfairCredDto } from '../dto/betfairCred';
import { GetBetfairAuthDto } from '../dto/getBetfairAuth';


@Injectable()
export class AuthBetfairService {

  constructor(
    private redisService: RedisMultiService,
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
          if (callback) callback({ bf_username: betfairCred.USERNAME, token: response.sessionKey, app_key: betfairCred.APP_KEY });
        } else if (err) {
          this.logger.error(`BETFAIR login  user name ${betfairCred.USERNAME}: ${err}`, AuthBetfairService.name);
         await  this.clearSessionToken(betfairCred.USERNAME)
         await this.deactivateBfAccount(betfairCred.USERNAME)
          callback(null);
        }
      });
    } catch (err) {
      this.logger.error(`betfair login: ${err}`, AuthBetfairService.name);
      callback(null);
    }
  }

  private async  deactivateBfAccount(USERNAME)
  {
    try{
    await axios.post(`${process.env.API_SERVER_URL}/v1/api/bf_account/enable_disable`,{ IS_ACTIVE:false,USERNAME});
    } catch (err) {
      this.logger.error(`deactivate Bf Account : ${err}`, AuthBetfairService.name);
     }

  }

  async getStoredBfAuth(): Promise<GetBetfairAuthDto[] | null> {
    const bf_token_st = await this.redisService.get(configuration.redis.client.clientBackEnd,
      CachedKeys.getBetfairSessionCacheKey());
    if (!bf_token_st) return null;
    return JSON.parse(bf_token_st)

  }

  /**
   * Retrieves Betfair authentication token from Redis.
   *
   * @returns Promise that resolves to Betfair authentication token.
   */
  async getBetfairAuthRedisToken(): Promise<GetBetfairAuthDto | null> {
    try {
      const bf_tokens = await this.getStoredBfAuth();
      if (bf_tokens?.length > 0) return bf_tokens[0] as GetBetfairAuthDto;
      const betfairCreds = await this.getBetfairCreds();
      for (const betfairCred of betfairCreds) {
      
        const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
          this.login((sessionKey) => resolve(sessionKey), betfairCred);
        });
        await this.setBetfairAuthRedis(auth.token, auth.bf_username, auth.app_key,betfairCred.CURRENCY_CODE);
        if (auth) return auth;
      }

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
  async setBetfairAuthRedis(token: string, bf_username: string, app_key: string, src_currency): Promise<string> {
    
  
    const auth = { bf_username, token, app_key , src_currency};

    const bf_tokens = await this.getStoredBfAuth();
    // Initialize auths with the filtered array or an empty array
    const auths = (bf_tokens ?? []).filter(a => a.bf_username !== bf_username);
    // Add the new auth
    auths.push(auth);
    return await this.updateStoreBfAuth(auths);
  }



  private async updateStoreBfAuth(bf_tokens_updated: GetBetfairAuthDto[]) {
    return await this.redisService.set(
      configuration.redis.client.clientBackEnd,
      CachedKeys.getBetfairSessionCacheKey(),
      Number(process.env.BF_TOKEN_TTL) || 36000,
      JSON.stringify(bf_tokens_updated)
    );
  }

  /**
   * Retrieves Betfair credentials from the server.
   *
   * @returns Promise that resolves to an array of Betfair credentials.
   */
  private async getBetfairCreds(): Promise<BetfairCredDto[]> {
    try {
      const response = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account/quote`);
      return response?.data?.result?.length > 0 ? (response?.data.result as BetfairCredDto[]).filter(b => b.IS_ACTIVE == true) : null;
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


  private async getBetfairAccountCred(user_id): Promise<BetfairCredDto | null> {
    try {
      const response = await axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account/bf/account/${user_id}`);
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
      const bf_tokens = await this.getStoredBfAuth();
      if (!bf_tokens?.find(b => b.bf_username == bf_username)) return false;
      const bfTokensFiltered = bf_tokens.filter(b => b.bf_username !== bf_username)
      await this.updateStoreBfAuth(bfTokensFiltered);
      return true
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
      const sessionToken = (await this.getStoredBfAuth())?.find(s => s.bf_username == bf_username)
      if (sessionToken) {
       
        return sessionToken};
      const betfairCred = await this.getBetfairCred(bf_username)
      if (!betfairCred || !betfairCred?.IS_ACTIVE) return null;
      const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
        this.login((sessionKey) => resolve(sessionKey), betfairCred);
      });
      await this.setBetfairAuthRedis(auth.token, auth.bf_username, auth.app_key,betfairCred.CURRENCY_CODE);
      return {...auth,  src_currency:betfairCred.CURRENCY_CODE}
    } catch (err) {
      this.logger.error(`Error getting session key: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }



  async getSessionKeyBfAccount(user_id?: string): Promise<GetBetfairAuthDto | null> {
    try {
      const sessionToken = await this.redisService.get(configuration.redis.client.clientBackEnd, CachedKeys.getBetfairSessionTokenCacheKey(user_id))
    
      if (sessionToken) return JSON.parse(sessionToken) as GetBetfairAuthDto;
      const betfairCred = await this.getBetfairAccountCred(user_id)
      if (!betfairCred || !betfairCred?.IS_ACTIVE) return null;
      const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
        this.login((sessionKey) => resolve(sessionKey), betfairCred);
      });

      await this.redisService.set(configuration.redis.client.clientBackEnd, CachedKeys.getBetfairSessionTokenCacheKey(user_id),
       Number(process.env.BF_TOKEN_TTL) || 36000, JSON.stringify({...auth, dist_currency:betfairCred.CURRENCY_CODE}))
      return {...auth, dist_currency:betfairCred.CURRENCY_CODE}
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
        return  await this.getSessionKey(bf_cred.USERNAME)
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
