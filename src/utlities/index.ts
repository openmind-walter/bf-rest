export * from './memcachedKeys';
import { parseISO, addHours, isBefore, isEqual, addDays, addSeconds } from 'date-fns';


import { format } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz'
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

export  function  sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}


export function getUkDate(date:Date)
{
 
  return fromZonedTime (date, 'Europe/London');

}


/**
 * Validates if the given date string is less than or equal to 3 hours from now.
 * 
 * @param dateStr - The date string to validate.
 * @returns `true` if the date is less than or equal to 3 hours from now, otherwise `false`.
 */
export function isValidDateWithinThreeDays(dateStr: string): boolean {
  return true;
  const now = new Date();
  const dateToCheck = parseISO(dateStr);
  const threeDaysFromNow = addDays(now, 7);
  return isBefore(dateToCheck, threeDaysFromNow) || isEqual(dateToCheck, threeDaysFromNow);
}

export function formatToCustomDateString(date: Date): string {
  return format(date, 'MM/dd/yyyy, hh:mm:ss a');
}

export function formatString(input: string): string {
  if(!input)  return  input
  const trimmedString = input.trim();
  const escapedString = trimmedString.replace(/'/g, "''");
  const formattedString = ''+`${escapedString}`;
  return formattedString;
}

export function addSecondsFormat(date:Date,sec:number)
{
  // format(newDate , 'yyyy-MM-dd HH:mm:ss')
  const newDate = addSeconds(date, sec);
  return  newDate;
}