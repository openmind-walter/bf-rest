export * from './memcachedKeys';
export * from './customLocale';
import { parseISO, isBefore, addDays, addSeconds, isToday as checkIsToday, startOfDay, isAfter, } from 'date-fns';


import { format } from 'date-fns';
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import configuration from 'src/configuration';
import { MarketBettingType, MarketCatalogue, RunnerCatalogue } from 'src/models';
export function generatePacketID(): number {
  const min = 100000000;
  const max = 999999999;
  return Math.floor(Math.random() * (max - min + 1) + min);
}



export function getIndex(enumType: any, value: any): number {
  const index = Object.values(enumType).indexOf(value);
  return index !== -1 ? index : -1; // Return -1 if not found
}

export function getValueFromIndex(enumType: any, index: number): any {
  const keys = Object.keys(enumType).filter(k => isNaN(Number(k))); // Filter out numeric keys
  return enumType[keys[index]];
}



export function arrayToObjectString(arr: number[]): string {
  const obj = arr.reduce((acc, value, index) => {
    if (index === 0) {
      return `{${value}`;
    } else {
      return `${acc},${value}`;
    }
  }, '');

  return `${obj}}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}


export function getUkDate(date) {
  let dataValue = date;
  dataValue.setUTCHours(23, 59, 59, 59);
  return dataValue;
}


export function getUTCDate(date: Date) {
  const utcTime = date.toUTCString();
  return new Date(utcTime);
}


export function getLondonDate(date: Date) {
  const timeZone = 'Europe/London';
  const londonTime = new Intl.DateTimeFormat('en-GB', { timeZone }).format(date);
  const originalTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC' }).format(date);
  if (londonTime === originalTime) {
    return date;

  } else {
    return toZonedTime(date, timeZone);
  }
}

/**
 * Validates if the given date string is less than or equal to 3 hours from now.
 * 
 * @param dateStr - The date string to validate.
 * @returns `true` if the date is less than or equal to 3 hours from now, otherwise `false`.
 */
export function isValidDateWithinDays(dateStr: string, validateAfter = false): boolean {

  const bufferDays = process.env.MARKET_BUFFER_DAYS ? Number(process.env.MARKET_BUFFER_DAYS) : 3;
  const now = new Date();
  const start = startOfDay(now);
  const end = addDays(start, bufferDays);
  const dateToCheck = parseISO(dateStr);
  if (validateAfter)
    return isAfter(dateToCheck, start) && isBefore(dateToCheck, end);
  return isBefore(dateToCheck, end);
}

export function formatToCustomDateString(date: Date): string {
  return format(date, 'MM/dd/yyyy, hh:mm:ss a');
}

export function formatString(input: string): string {
  if (!input) return input
  const trimmedString = input.trim();
  const escapedString = trimmedString.replace(/'/g, "''");
  const formattedString = '' + `${escapedString}`;
  return formattedString;
}

export function addSecondsFormat(date: Date, sec: number) {
  // format(newDate , 'yyyy-MM-dd HH:mm:ss')
  const newDate = addSeconds(date, sec);
  return newDate;
}



export function sortByDateString(data: string[]): string[] {
  // Get current date in UK time zone
  const currentUKDate = getUTCDate(new Date());
  // Filter and sort the data by extracting the day and month
  return data
    .filter(dateStr => {
      const fixtureDate = extractFullDate(dateStr);
      return addDays(fixtureDate, 1) >= currentUKDate;
    })
    .sort((a, b) => {
      const dateA = extractDate(a);
      const dateB = extractDate(b);

      // Compare by month first, then by day
      if (dateA.month !== dateB.month) {
        return dateA.month - dateB.month;
      }
      return dateA.day - dateB.day;
    });
}

// Helper function to extract day and month from the string
function extractDate(fixture: string): { day: number, month: number } {
  const regex = /(\d{1,2}) (\w{3})/;  // Regex to match day and month (e.g., "10 Sep")
  const monthMap: Record<string, number> = {
    "Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6,
    "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12
  };

  const match = fixture.match(regex);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = monthMap[match[2]];
    return { day, month };
  }

  return { day: 0, month: 0 };  // Default if no match
}

function extractFullDate(fixture: string): Date {
  const regex = /(\d{1,2}) (\w{3})/;  // Regex to match day and month (e.g., "10 Sep")
  const monthMap: Record<string, number> = {
    "Jan": 0, "Feb": 1, "Mar": 2, "Apr": 3, "May": 4, "Jun": 5,
    "Jul": 6, "Aug": 7, "Sep": 8, "Oct": 9, "Nov": 10, "Dec": 11  // Zero-indexed months
  };

  const match = fixture.match(regex);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = monthMap[match[2]];

    // Construct a date with the current year (assuming the year is the same)
    const year = new Date().getFullYear();
    return new Date(year, month, day); // No need to subtract 1 from month, already zero-indexed
  }

  return new Date(0);  // Default if no match
}

// Helper function to replace abbreviated month name with full month name
export function replaceMonthWithFullName(fixture: string): string {
  const regex = /(\d{1,2}) (\w{3})/;  // Regex to match day and month
  const fullMonthMap: Record<string, string> = {
    "Jan": "January", "Feb": "February", "Mar": "March", "Apr": "April", "May": "May",
    "Jun": "June", "Jul": "July", "Aug": "August", "Sep": "September",
    "Oct": "October", "Nov": "November", "Dec": "December"
  };

  return fixture.replace(regex, (match, day, shortMonth) => {
    const fullMonth = fullMonthMap[shortMonth];
    return `${day} ${fullMonth}`;
  });
}



export function generateFixtureId(i: number): string {
  const baseNumber = 310679252903082250n;
  const sum = baseNumber + BigInt(i);
  const sumStr = sum.toString();

  const maxLength = 18;

  if (sumStr.length > maxLength) {
    return sumStr.slice(0, maxLength);
  } else if (sumStr.length < maxLength) {
    return sumStr.padStart(maxLength, '0');
  }

  return sumStr;
}


//   const parsedDate = parseISO(date);
// return checkIsToday(parsedDate);
export function isTodayAndAfterNow(date: string): boolean {
  // Parse the input date as UTC
  const given = new Date(date);
  // Get current time in UTC
  const now = new Date();
  const nowUtc = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
    now.getUTCMilliseconds()
  ));

  // Check if given time is after now (both in UTC)
  const isAfterNow = given > nowUtc;

  // Check if both are on the same UTC day
  const isSameUtcDate =
    given.getUTCFullYear() === nowUtc.getUTCFullYear() &&
    given.getUTCMonth() === nowUtc.getUTCMonth() &&
    given.getUTCDate() === nowUtc.getUTCDate();

  return isAfterNow && isSameUtcDate;
}


export function getUniqueFromStringList(arr: string[]): string[] {
  return Array.from(new Set(arr));
}
export function getSanitizedRedisUrl(redisUrl: string): string {
  return redisUrl.endsWith('/') ? redisUrl.slice(0, -1) : redisUrl;
}



export function getSupportedLocales() {
  return configuration.betfair.localeSupported;
  //  process.env.SUPPORTED_LOCALES ? process.env.SUPPORTED_LOCALES.split(',') : [configuration.betfair.defualtLocal];
}

export function getNavigationUrl(locale: string) {
  return `https://api.betfair.com/exchange/betting/rest/v1/${locale ? locale : configuration.betfair.defualtLocal}/navigation/menu.json`
}

export function removeDecimalPart(number: number | string): string {
  return Math.floor(Number(number)).toString();
}

export function minusFivePercent(value: number): number {
  return Math.floor(value * 0.95);
}


export function generateGUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}


export const sortMarkets = (markets: MarketCatalogue[]): MarketCatalogue[] => {
  if (!markets?.length) return [];
  return markets.sort((a, b) => {
    const priority = ["WIN", "MATCH_ODDS"];

    const typeA = a.description?.marketType ?? "";
    const typeB = b.description?.marketType ?? "";
    const indexA = priority.indexOf(typeA);
    const indexB = priority.indexOf(typeB);
    if (indexA !== -1 && indexB === -1) return -1;
    if (indexB !== -1 && indexA === -1) return 1;
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;// Keep the rest in their original order
    return 0;
  });
};


export function filterAndFormatMarkets(markets: MarketCatalogue[]): MarketCatalogue[] {
   return markets;
  // if (!process.env.API_SERVER_URL?.includes('dev') && !process.env.API_SERVER_URL?.includes('uat'))
  markets = filterOutDisabledMarketType(markets);
  markets = formatAsianHandicapMarkets(markets)
  return markets;
}

function filterOutDisabledMarketType(markets: MarketCatalogue[]): MarketCatalogue[] {
  const disabledMarketTypesSet = new Set(configuration.betfair.disabledMarketTypes);
  const disabledMarketsSet = new Set(configuration.betfair.disabledMarkets);
  const disabledMarketBettingTypeSet = new Set(configuration.betfair.disabledMarketBettingType);

  console.log('Disabled Market Types:')
  return markets.filter(m =>
    !disabledMarketTypesSet.has(m.description?.marketType) &&
    !disabledMarketBettingTypeSet.has(m.description?.bettingType) &&
    !disabledMarketsSet.has(m.marketName)
  );
}

function formatAsianHandicapMarkets(markets: MarketCatalogue[]) {
  return markets.map(market => {
    if (market.description?.bettingType != MarketBettingType.ASIAN_HANDICAP_SINGLE_LINE &&
      market.description?.bettingType != MarketBettingType.ASIAN_HANDICAP_DOUBLE_LINE
    ) {
      return market;
    }
    const applySign = market?.marketName == "Goal Lines" ? false : true;
    const runners = market.runners.map((runner: RunnerCatalogue) => ({
      ...runner,
      handicapLabel: formatHandicapLabel(runner.handicap, applySign),
      handicapValues: getHandicapValues(runner.handicap),
    }));

    return {
      ...market,
      runners,
    };
  });
}

function formatHandicapLabel(h: number, applySign: boolean): string | undefined {
  if (h == undefined) return;
  if (h == 0) return '0.0';
  const absH = Math.abs(h);
  const sign = applySign ? h < 0 ? '-' : '+' : '';
  const decimal = absH % 1;

  if (decimal === 0.25 || decimal === 0.75) {
    const lower = absH - 0.25;
    const upper = absH + 0.25;
    return `${sign}${lower.toFixed(1)} & ${sign}${upper.toFixed(1)}`;
  }

  return `${sign}${absH.toFixed(1)}`;
}



function getHandicapValues(h?: number): number[] {
  if (h == undefined) return [];

  const absH = Math.abs(h);
  const sign = h < 0 ? -1 : 1;
  const decimal = absH % 1;

  if (decimal === 0.25 || decimal === 0.75) {
    const lower = (absH - 0.25) * sign;
    const upper = (absH + 0.25) * sign;
    return [parseFloat(lower.toFixed(2)), parseFloat(upper.toFixed(2))];
  }

  return [parseFloat((absH * sign).toFixed(2))];
}

export function getHandicapValuesByBettingType(bettingType: string, handicap?: number) {
  if (!bettingType?.includes('ASIAN')) return [];
  return getHandicapValues(handicap);

}
export function getRunnerNameByMarketName(marketName: string, bettingType: string, name: string, handicap?: number) {
  const applySign = marketName == "Goal Lines" ? false : true;
  if (!bettingType?.includes('ASIAN')) return name;
  return `${name} ${formatHandicapLabel(handicap, applySign)}`;
}



export function isAfterNow(givenUtcIso) {
  const now = new Date();
  const given = new Date(givenUtcIso);

  return given > now;
}


function checkFormatRaceMarkets(markets: MarketCatalogue[]): MarketCatalogue[] {
  const raceEventTypes = new Set(['7', '4339']);
  return markets.map(market =>
    raceEventTypes.has(market.eventType.id)
      ? { ...market, marketName: renameNavRaceMarketName(market.marketName, market.description?.marketType) }
      : market
  );
}



export function renameNavRaceMarketName(name, MarketType: string) {
  switch (MarketType) {
    case 'FORECAST':
      return 'Forecast';
    case 'PLACE':
      return "To Be Placed";
    case 'WIN':
      return "Win";
    case 'MATCH_BET':
      return 'Match Bet 1'
    default:
      return name;
  }
}


export function extractBfStreamStatusValues(snapshot: Record<string, any>): any[] {
  return Object.entries(snapshot)
    .filter(([key]) => key.startsWith("bf_"))
    .map(([, value]) => value);
}

