import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import { MemcachedKeys } from 'src/utlities/memcachedKeys';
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
   * @param bf_id Optional Betfair ID to specify which Betfair account to log in. If not provided, it will use default credentials.
   */
  private async login(callback: (getBetfairTokenDto: GetBetfairAuthDto) => void, betfairCred: BetfairCredDto) {
    try {
      const session = new Betfair.BetfairSession(betfairCred.BETFAIR_APPKEY);
      session.keepAlive();
      session.login(betfairCred.BETFAIR_USERNAME, betfairCred.BETFAIR_PASSWORD, async (err, response: BetfairAuth) => {
        if (response) {
          await this.setBetfairAuthRedis(response, betfairCred.id, betfairCred.BETFAIR_APPKEY);
          if (callback) callback({ bf_id: betfairCred.id, token: response.sessionKey, appKey: betfairCred.BETFAIR_APPKEY });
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
        auth = await this.redisService.getBfAuth(MemcachedKeys.getBetfairSessionTokenCacheKey(betfairCred.id));
        if (auth) break;
      }
      if (!auth)
        for (const betfairCred of betfairCreds) {
          auth = await new Promise<GetBetfairAuthDto | null>((resolve) => {
            this.login((sessionKey) => resolve(sessionKey), betfairCred);
          });
          if (auth) break;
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
  async setBetfairAuthRedis(response: BetfairAuth, id: string, appKey): Promise<string> {
    return await this.redisService.setBfAuth(
      MemcachedKeys.getBetfairSessionTokenCacheKey(id),
      response.duration,
      { bf_id: id, token: response.responseBody.token, appKey }
    );
  }

  /**
   * Retrieves Betfair credentials from the server.
   *
   * @returns Promise that resolves to an array of Betfair credentials.
   */
  private async getBetfairCreds(): Promise<BetfairCredDto[]> {
    try {
      const response = await axios.get(`${process.env.BETFAIR_CREDS_SERVER}/bf_creds`);
      return response?.data ? response?.data : null;
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, AuthBetfairService.name);
      return [];
    }
  }

  /**
   * Retrieves specific Betfair credential from the server.
   *
   * @param id Betfair credential ID.
   * @returns Promise that resolves to a Betfair credential or null if not found.
   */
  private async getBetfairCred(id): Promise<BetfairCredDto | null> {
    try {
      const response = await axios.get(`${process.env.BETFAIR_CREDS_SERVER}/bf_creds/${id}`);
      return response?.data ? response?.data : null;
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, AuthBetfairService.name);
      return null;
    }
  }


  /**
* Clears the session token for a given Betfair ID from the cache.
* @param {string} bf_id - The Betfair ID for which the session token needs to be cleared.
* @returns {boolean} - Returns true if the session token is successfully cleared, otherwise false.
*/
  async clearSessionToken(bf_id) {
    try {
      return (await this.redisService.del(MemcachedKeys.getBetfairSessionTokenCacheKey(bf_id))) == 1 ? true : false;
    } catch (err) {
      this.logger.error(`Error getting betfairAuthRedisKey: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Retrieves the session token from Redis.
   * If the token is not found, performs login and retries.
   *
   * @param bf_id Optional Betfair ID to specify which Betfair account to retrieve session token for.
   * @returns Promise that resolves to the session token or null if not found.
   */
  async getSessionKey(bf_id?: string): Promise<GetBetfairAuthDto | null> {
    try {
      if (!bf_id) return await this.getBetfairAuthRedisToken();
      const sessionToken = await this.redisService.getBfAuth(MemcachedKeys.getBetfairSessionTokenCacheKey(bf_id));
      if (sessionToken) return sessionToken;
      const bf_cred = await this.getBetfairCred(bf_id)
      if (!bf_cred) return null;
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
        const sessionToken = await this.redisService.getBfAuth(MemcachedKeys.getBetfairSessionTokenCacheKey(bf_cred.id));
        if (sessionToken) return sessionToken as GetBetfairAuthDto;
        const sessionLoginToken = new Promise<GetBetfairAuthDto | null>((resolve) => {
          this.login((sessionKey) => resolve(sessionKey), bf_cred);
        });
        if (!sessionLoginToken) return { bf_id: bf_cred.id, appKey: bf_cred.BETFAIR_APPKEY, token: null }
        else return sessionLoginToken;
      }))

    } catch (err) {
      this.logger.error(`Error get all betfair token with bf_ids: ${err}`, AuthBetfairService.name);
      throw new InternalServerErrorException(err.message);
    }
  }

}
