import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Betfair from 'betfair';
import { LoggerService } from 'src/common';
import { MemcachedKeys } from 'src/utlities/memcachedKeys';
import { BetfairAuth } from '../../models/bfApiTypes';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class AuthBetfairService {
  redisSessionKey = MemcachedKeys.getBetfairSessionTokenCacheKey();
  constructor(
    private redisService: RedisService,
    private configService: ConfigService,
    private logger: LoggerService,
  ) { }

  /**
   * Logs in to Betfair and sets the session token in Redis.
   *
   * @param callback Optional callback function to be called after successful login.
   */
  private login(callback?: () => void) {
    const session = new Betfair.BetfairSession(
      this.configService.get('BETFAIR_APPKEY'),
    );
    session.keepAlive()
    session.login(
      this.configService.get('BETFAIR_USERNAME'),
      this.configService.get('BETFAIR_PASSWORD'),
      async (err, response: BetfairAuth) => {
        if (response) {
          const res = await this.setBetfairAuthRedis(response);
          if (res && callback) callback();
        } else if (err) {
          this.logger.error(
            `Error BETFAIR  login : ${err}`,
            AuthBetfairService.name,
          );
          throw new InternalServerErrorException(err.message);
        };
      },
    );
  }

  /**
   * Sets Betfair authentication information in Redis.
   *
   * @param response Betfair authentication response containing the session token.
   * @returns Promise that resolves to string if the session token is successfully set in Redis.
   */
  async setBetfairAuthRedis(response: BetfairAuth): Promise<string> {
    return await this.redisService.setex(
      this.redisSessionKey,
      response.duration,
      response.responseBody.token,
    );
  }

  /**
   * Retrieves the session token from Redis.
   * If the token is not found, performs login and retries.
   *
   * @returns Promise that resolves to the session token.
   */
  async getSessionKey(): Promise<string | undefined> {
    try {
      const sessionToken = await this.redisService.get(this.redisSessionKey);
      if (sessionToken) {
        return sessionToken;
      } else {
        this.login(() => this.getSessionKey());
      }
    } catch (err) {
      console.error(err);
      this.logger.error(
        `Error get session Key : ${err}`,
        AuthBetfairService.name,
      );
      throw new InternalServerErrorException(err.message);
    }
  }
}
