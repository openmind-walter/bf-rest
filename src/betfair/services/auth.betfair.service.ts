import { Injectable, InternalServerErrorException } from '@nestjs/common';
import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import configuration from 'src/configuration';
import { MemcachedKeys } from 'src/utlities/memcachedKeys';
import { BetfairAuth } from '../../models/bfApiTypes';
import { RedisService } from '../../redis/redis.service';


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
  private async login(callback, bf_id?) {
    try {
      const key = bf_id ? bf_id : await this.getBetfairAuthRedisKey();
      const betfairAuth = configuration.betfair.auth[key];
      if (!betfairAuth) return callback(null);
      const session = new Betfair.BetfairSession(
        betfairAuth.BETFAIR_APPKEY
      );
      session.keepAlive();
      session.login(betfairAuth.BETFAIR_USERNAME,
        betfairAuth.BETFAIR_PASSWORD,
        async (err, response: BetfairAuth) => {
          if (response) {
            const res = await this.setBetfairAuthRedis(response, key);
            if (res) callback(response.sessionKey);
          } else if (err) {
            this.logger.error(
              `Error BETFAIR login: ${err}`,
              AuthBetfairService.name,
            );
            throw new InternalServerErrorException(err.message);
          }
        },
      );
    } catch (err) {
      this.logger.error(
        `Error betfair  login: ${err}`,
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }

  private async getBetfairAuthRedisKey() {
    try {
      let i = 0
      while (true) {
        const token = await this.redisService.get(MemcachedKeys.getBetfairSessionTokenCacheKey(i));
        if (!token) {
          return MemcachedKeys.getBetfairSessionTokenCacheKey(i)
        }
        i++;
      }
    } catch (err) {
      this.logger.error(
        `Error getting  getbetfairAuthRedisKey: ${err}`,
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }

  private async getBetfairAuthRedisToken() {
    try {
      let i = 0
      while (i < 5) {
        const token = await this.redisService.get(MemcachedKeys.getBetfairSessionTokenCacheKey(i));
        if (!token) {
          return token;
        }
        i++;
      }
      return null
    } catch (err) {
      this.logger.error(
        `Error getting  getbetfairAuthRedis token: ${err}`,
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }

  }

  /**
   * Sets Betfair authentication information in Redis.
   *
   * @param response Betfair authentication response containing the session token.
   * @returns Promise that resolves to string if the session token is successfully set in Redis.
   */
  async setBetfairAuthRedis(response: BetfairAuth, id): Promise<string> {
    return await this.redisService.setex(
      MemcachedKeys.getBetfairSessionTokenCacheKey(id),
      response.duration,
      response.responseBody.token,
    );
  }

  /**
   * Retrieves the session token from Redis.
   * If the token is not found, performs login and retries.
   *
   * @returns Promise that resolves to the session token or null if not found.
   */
  async getSessionKey(bf_id?: string): Promise<string | null> {
    try {
      let sessionToken = null

      if (bf_id) {
        sessionToken = await this.redisService.get(MemcachedKeys.getBetfairSessionTokenCacheKey(bf_id));
        if (sessionToken) {
          return sessionToken;
        } else {
          return await new Promise<string>((resolve) => {
            this.login(() => resolve, bf_id);
          });
        }
      }
      else {
        sessionToken = await this.getBetfairAuthRedisToken();
        if (sessionToken) {
          return sessionToken;
        } else {
          return await new Promise<string>((resolve) => {
            this.login(() => resolve);
          });

        }
      }
    } catch (err) {
      this.logger.error(
        `Error getting session key: ${err}`,
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }
}
