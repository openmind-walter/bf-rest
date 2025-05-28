import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';

import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import { RedisMultiService } from 'src/redis/redis.multi.service';
import { addSecondsFormat, formatToCustomDateString } from 'src/utlities';
import { CachedKeys } from 'src/utlities/memcachedKeys';
import { BetfairAuth } from '../../models/bfApiTypes';
import { BetfairCredDto } from '../dto/betfairCred';
import { GetBetfairAuthDto } from '../dto/getBetfairAuth';
import { BfAccountService } from './bf.account.service';
import { AxiosInstance } from 'axios';


@Injectable()
export class AuthBetfairService {
  private lastUnsuccessfulLogin: { [username: string]: number } = {};
  private lastUnsuccessfulLoginError: { [username: string]: string } = {}
  constructor(
    @Inject('AXIOS_POOL_INSTANCE') private readonly axios: AxiosInstance,
    private redisService: RedisMultiService,
    private logger: LoggerService,
    private bfAcountService: BfAccountService,

  ) {

  }






  /**
   * Logs in to Betfair and sets the session token in Redis.
   *
   * @param callback Optional callback function to be called after successful login.

   */
  private async login(callback: (getBetfairTokenDto: GetBetfairAuthDto) => void, betfairCred: BetfairCredDto) {
    try {
      // Check if the last unsuccessful login was due to a temporary ban and if 30 minutes have passed
      const now = Date.now();
      const lastLoginAttempt = this.lastUnsuccessfulLogin[betfairCred.USERNAME];
      const lastLoginError = this.lastUnsuccessfulLoginError[betfairCred.USERNAME];

      if (
        lastLoginError == 'TEMPORARY_BAN_TOO_MANY_REQUESTS' &&
        lastLoginAttempt &&
        now - lastLoginAttempt < (Number(process.env.BF_TEMP_BAN_TIMEOUT) || 30 * 60 * 1000)) {
        console.log(formatToCustomDateString(new Date()), `Login attempt blocked due to temporary ban for user ${betfairCred.USERNAME}`);
        callback(null);
        return;
      }
      const session = new Betfair.BetfairSession(betfairCred.APP_KEY);
      session.login(betfairCred.USERNAME, betfairCred.PASSWORD, async (err, response: BetfairAuth) => {
        if (response) {
          if (callback) {
            this.lastUnsuccessfulLogin[betfairCred.USERNAME] = 0; // Reset on successful login
            this.lastUnsuccessfulLoginError[betfairCred.USERNAME] = null;
            callback({ bf_username: betfairCred.USERNAME, token: response.sessionKey, app_key: betfairCred.APP_KEY })
          };
        } else if (err) {
          this.handleLoginError(err, callback, betfairCred)
          await this.clearSessionToken(betfairCred.USERNAME);

          callback(null);
        }
      });
    } catch (err) {
      this.handleLoginError(err, callback, betfairCred)
      callback(null)
    }
  }

  private retryIntervals: { [username: string]: NodeJS.Timeout } = {};
  private clearRetryIntervals(username) {
    if (this.retryIntervals[username]) {
      clearInterval(this.retryIntervals[username]);
      delete this.retryIntervals[username];
    }
  }
  private async handleLoginError(
    err: any,
    callback, betfairCred: BetfairCredDto
  ) {
    const now = Date.now();
    const errorMessage = err?.message || err;
    const username = betfairCred?.USERNAME;

    if (!(errorMessage.includes('aborted'))) {
      this.lastUnsuccessfulLogin[username] = now;
      this.lastUnsuccessfulLoginError[username] = errorMessage;
      await this.clearSessionToken(username);
      await this.bfAcountService.deactivateBfAccount(username);
    }
    if (errorMessage.includes('TEMPORARY_BAN_TOO_MANY_REQUESTS')) {
      this.logger.error(`Temporary ban detected for user ${username}.`, AuthBetfairService.name);
      this.clearRetryIntervals(username)
    } else if (
      errorMessage.includes('INVALID_USERNAME_OR_PASSWORD') ||
      errorMessage.includes('ACCOUNT_PENDING_PASSWORD_CHANGE')
    ) {
      this.logger.error(`Invalid credentials or password change required for user ${username}.`, AuthBetfairService.name);
      this.clearRetryIntervals(username)
    }
    else if (errorMessage.includes('aborted')) {
      if (this.retryIntervals[username]) {
        return;
      }
      this.retryIntervals[username] = setInterval(() => {
        this.login((response) => {
          if (response) {
            this.clearRetryIntervals(username)
            this.logger.info(`Login retry successful for user ${username}.`, AuthBetfairService.name);
            callback(response);
          }
          else {
            this.logger.error(`Betfair login for user ${username}: ${errorMessage}`, AuthBetfairService.name);
          }
        }, betfairCred);
      }, 5 * 60 * 1000); // 5 minutes
    } else {
      this.logger.error(`betfair login for user ${username}: ${errorMessage}`, AuthBetfairService.name);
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
  quoteMutex = Promise.resolve();
  async getBetfairAuthRedisToken(): Promise<GetBetfairAuthDto | undefined> {
    let result: GetBetfairAuthDto | undefined;
    try {
      await this.quoteMutex;
      this.quoteMutex = (async () => {
        try {
          const bf_tokens = await this.getStoredBfAuth();
          if (bf_tokens?.length > 0) {
            result = bf_tokens[0] as GetBetfairAuthDto;
          } else {
            result = await this.updateBetfairQuoteAccountCredential();
          }
        } catch (error) {
          this.quoteMutex = Promise.resolve();
          throw error;
        }
      })();
      await this.quoteMutex;
      return result;
    } catch (err) {
      this.logger.error(`Error getting Betfair token: ${err}`, AuthBetfairService.name);
      return;
    }
  }




  async updateBetfairQuoteAccountCredential() {
    try {
      const betfairCreds = await this.bfAcountService.getBetfairCreds();
      for (const betfairCred of betfairCreds) {
        const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
          this.login((sessionKey) => resolve(sessionKey), betfairCred);
        });
        if (auth)
          await this.setBetfairAuthRedis(auth.token, auth.bf_username, auth.app_key, betfairCred.CURRENCY_CODE);
        if (auth) return auth;
      }

    } catch (error) {
      this.logger.error(`Error update Betfair Quote Account Credential(: ${error}`, AuthBetfairService.name);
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

    const ttl = Number(process.env.BF_TOKEN_TTL) || 36000;
    const auth = { bf_username, token, app_key, src_currency, expires_on: addSecondsFormat(new Date(), ttl) };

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

        return sessionToken
      };
      const betfairCred = await this.bfAcountService.getBetfairCred(bf_username)
      if (!betfairCred || !betfairCred?.IS_ACTIVE) return null;
      const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
        this.login((sessionKey) => resolve(sessionKey), betfairCred);
      });
      if (auth)
        await this.setBetfairAuthRedis(auth.token, auth.bf_username, auth.app_key, betfairCred.CURRENCY_CODE);
      return { ...auth, src_currency: betfairCred.CURRENCY_CODE }
    } catch (err) {
      this.logger.error(`Error getting session key: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }



  bfMutex = Promise.resolve();
  async getSessionKeyBfAccount(user_id: string): Promise<GetBetfairAuthDto | null> {
    let result: GetBetfairAuthDto | null = null;
    try {
      await this.bfMutex;
      this.bfMutex = (async () => {
        const sessionToken = await this.redisService.get(
          configuration.redis.client.clientBackEnd,
          CachedKeys.getBetfairSessionTokenCacheKey(user_id)
        );
        if (sessionToken) {
          result = JSON.parse(sessionToken) as GetBetfairAuthDto;
          return;
        }
        const betfairCred = await this.bfAcountService.getBetfairAccountCred(user_id);
        if (!betfairCred) {
          this.logger.error(`get session key Bf account : from DB Betfair account not found or inactive for user ${user_id} , ${JSON.stringify(betfairCred)}`, AuthBetfairService.name);
          result = null;
          return;
        }
        const auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
          this.login((sessionKey) => resolve(sessionKey), betfairCred);
        });
        if (auth) {
          const ttl = Number(process.env.BF_TOKEN_TTL) || 36000;
          await this.redisService.set(
            configuration.redis.client.clientBackEnd,
            CachedKeys.getBetfairSessionTokenCacheKey(user_id),
            ttl,
            JSON.stringify({
              ...auth,
              dist_currency: betfairCred.CURRENCY_CODE,
              expires_on: addSecondsFormat(new Date(), ttl)
            })
          );
          result = { ...auth, dist_currency: betfairCred.CURRENCY_CODE };
        } else {
          this.logger.error(`getSessionKeyBfAccount: unable to login to betfair for user ${user_id}`, AuthBetfairService.name);
          result = null;
        }
      })();
      await this.bfMutex
      return result;
    } catch (err) {
      this.logger.error(`Error getting Betfair token: ${err}`, AuthBetfairService.name);
      return null;
    }
  }


  /**
 * Retrieves session tokens for all Betfair credentials auth.
 * @returns {Promise<GetBetfairAuthDto[]>} A promise that resolves with an array of session tokens for all Betfair credentials.
 * @throws {InternalServerErrorException} Throws an error if there's an issue retrieving the tokens.
 */
  async getAllBetfairToken() {
    try {
      const betfairCreds = await this.bfAcountService.getBetfairCreds();
      if (!betfairCreds) {
        this.logger.error('Error Betfair of  quote type credential  not  found  from API Service ', AuthBetfairService.name)
        process.exit(0)
      }
      if (betfairCreds) {
        const tokens = await Promise.all(betfairCreds?.map(async (bf_cred) => {
          return await this.getSessionKey(bf_cred.USERNAME)
        }))
        return tokens.filter(token => token !== null && token !== undefined);
      }
      return []
    } catch (err) {
      this.logger.error(`Error get all betfair token with bf_usernames: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }


  /**
* Retrieves session tokens for all Betfair credentials auth BF  type.
* @returns {Promise<GetBetfairAuthDto[]>} A promise that resolves with an array of session tokens for all Betfair credentials.
* @throws {InternalServerErrorException} Throws an error if there's an issue retrieving the tokens.
*/
  async getAllBetfairAccountToken() {
    try {
      const betfairCreds = await this.bfAcountService.getBetfairAccountCreds();
      if (!betfairCreds) return []
      if (betfairCreds) {
        const tokens = await Promise.all(
          betfairCreds.map(async (bf_cred) => {
            return await this.getSessionKeyBfAccount(bf_cred.USERNAME);
          })
        );
        return tokens.filter(token => token !== null && token !== undefined);
      }
      return []
    } catch (err) {
      this.logger.error(`Error get all betfair token  of bf type: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }



  /**
   * Makes a POST request to the specified URL with the provided data and headers.
   * Optimized for high concurrency by reusing the Axios instance and avoiding unnecessary synchronous work.
   *
   * @param {string} url - The URL to which the request is made.
   * @param {string} def - The JSON string representing the data to be sent in the request body.
   * @param {string} sessionKey - The session key for authentication with the Betfair API.
   * @param {string} appKey - The application key for accessing the Betfair API.
   * @returns {Promise} - The Axios promise representing the HTTP request.
   */
  async makeRequest(
    url: string,
    def: string,
    sessionKey: string,
    appKey: string,
  ) {
    if (!sessionKey || !appKey) return;
    const start = Date.now();
    try {
      // Avoid calculating content-length synchronously, let Axios/node handle it
      const response = await this.axios.post(url, def, {
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'x-authentication': sessionKey,
          'x-application': appKey,
        },
        timeout: 10000, // Set a timeout to avoid hanging requests
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      });
      const duration = Date.now() - start;
      this.logger.info(
        `Betfair API request to ${url} took ${duration}ms`,
        AuthBetfairService.name,
      );
      return response;
    } catch (err) {
      const duration = Date.now() - start;
      this.logger.error(
        `Error making request to Betfair API (after ${duration}ms): ${err}`,
        AuthBetfairService.name,
      );
      throw err;
    }
  }

  async keepSessionAlive(betfairToken: GetBetfairAuthDto, type: string) {
    try {
      if (!betfairToken) return
      const session = new Betfair.BetfairSession(betfairToken.app_key);
      const response = await this.axios.post('https://identitysso.betfair.com/api/keepAlive', {}, {
        headers: {
          'X-Application': betfairToken.app_key,
          'X-Authentication': betfairToken.token,
        },
      });

      if (response?.data?.status == 'SUCCESS')
        console.log(formatToCustomDateString(new Date()), ` Betfair session keep alive ${type} type for  user name :`, betfairToken.bf_username);

    } catch (error) {
      this.logger.error(`Error keeping Betfair session alive: ${error}`, AuthBetfairService.name);
    }
  }

}
