import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { LoggerService } from 'src/common';
import { BetfairCredDto } from '../dto/betfairCred';




@Injectable()
export class BfAccountService {

  constructor(
    @Inject('AXIOS_POOL_INSTANCE') private readonly axios: AxiosInstance,
    private logger: LoggerService,
  ) { }




  async deactivateBfAccount(USERNAME) {
    try {
      await this.axios.post(`${process.env.API_SERVER_URL}/v1/api/bf_account/login_failed`, { USERNAME });
    } catch (err) {
      this.logger.error(`deactivate Bf Account : ${err}`, BfAccountService.name);
    }
  }

  /**
 * Retrieves Betfair credentials from the server.
 *
 * @returns Promise that resolves to an array of Betfair credentials of quote  type.
 */
  async getBetfairCreds(): Promise<BetfairCredDto[]> {
    try {
      const response = await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account/quote`);
      if (!response?.data?.result || response?.data?.result?.length < 1) {
        this.logger.error(' Error Betfair credential  not  found from DB ', BfAccountService.name)
        process.exit(0)
      }
      return response?.data?.result ?? []
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, BfAccountService.name);
      return [];
    }
  }



  /**
* Retrieves Betfair credentials from the server.
*
* @returns Promise that resolves to an array of Betfair credentials  of Bf type.
*/
  async getBetfairAccountCreds(): Promise<BetfairCredDto[]> {
    try {
      const response = await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account/users`);
      if (!response?.data?.result || response?.data?.result?.length < 1) {
        this.logger.error(' Error Betfair credential  not  found from DB ', BfAccountService.name)
        process.exit(0)
      }
      return response?.data?.result ?? []
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, BfAccountService.name);
      return [];
    }
  }



  /**
   * Retrieves specific Betfair credential from the server.
   *
   * @param bf_username  Betfair credential ID.
   * @returns Promise that resolves to a Betfair credential or null if not found.
   */
  async getBetfairCred(bf_username): Promise<BetfairCredDto | null> {
    try {
      const response = await this.axios.get(`${process.env.API_SERVER_URL}/bf_account/${bf_username}`);
      const cred = response?.data?.result ? response?.data.result[0] : null;
      if (!cred)
        this.logger.info(`Betfair Account not found  form DB: ${bf_username} ${response?.data?.result}`, BfAccountService.name);
      return cred
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, BfAccountService.name);
      return null;
    }
  }


  async getBetfairAccountCred(user_id): Promise<BetfairCredDto | null> {
    try {
      const response = await this.axios.get(`${process.env.API_SERVER_URL}/v1/api/bf_account/bf/account/${user_id}`);

      const cred = response?.data?.result ? response?.data.result[0] : null;
      if (!cred)
        this.logger.info(`Betfair Account not found  form DB: ${user_id} ${response?.data?.result}`, BfAccountService.name);

      return cred;
    } catch (err) {
      this.logger.error(`Error getBetfairCred : ${err}`, BfAccountService.name);
      return null;
    }
  }


}
