
import { EventType, NavMenu, NavMenuType } from "src/models";
import { NavEventType, NavMetaGroupType, Root } from "src/models/navigation";
import { generateFixtureId, isAfterNow, isTodayAndAfterNow, isValidDateWithinDays, sortByDateString } from ".";
import { EventNavGroupResult } from "src/models/eventNavGroup";
import { MarketEvent } from "src/betfair/dto/eventMarket.dto";
import { translateCustomOrder, translateEventType, translateFixtures, translateText } from "./customLocale";
import configuration from "src/configuration";

function findUniqueNavMenusById(navMenus: NavMenu[]): NavMenu[] {
  const seenIds = new Set<string>();
  return navMenus.filter(navMenu => {
    if (seenIds.has(navMenu.id)) {
      return false;
    } else {
      seenIds.add(navMenu.id);
      return true;
    }
  });
}


function checkIdEventMarket(event) {

  const isValid = [];

  if (event.type == NavMenuType.MARKET)
    isValid.push(isValidDateWithinDays(event.marketStartTime))
  else
    if (event?.children) {

      event?.children?.forEach(child => {
        if (child.type != NavMenuType.MARKET) return true;
        isValid.push(isValidDateWithinDays(child.marketStartTime))

      }

      )
      return isValid.find(i => i == true)
    }
    else return false

  return true
}


export function convertEventTypeToNavMenu(eventType, eventTypes?): NavMenu[] {

  const groupTypes: NavMenu[] = [];
  if (eventType?.children) {
    eventType?.children?.forEach(child => {
      // if (child.type ==NavMenuType.GROUP ) {
      //  const metaGroup= isNavMetaGroupType(child.name)
      // if (checkIdEventMarket(child)) 
      if (validateTime(child))
        groupTypes.push(new NavMenu(child.id, child.name, child.type as NavMenuType,
          [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])], {}, null))
      // }
    })

  }
  return groupTypes;
}



export function getEventTypeType(events: EventType[]) {
  return events?.map(eventType => {
    // const metaGroup= isNavMetaGroupType(eventType.name)
    return new NavMenu(eventType.id, eventType.name, NavMenuType.EVENT_TYPE, [], {}, null, null)
  });
}

export function findEventTypesById(root: Root, ids: (string | number)[]): NavEventType[] {
  const idSet = new Set(ids.map(id => id.toString()));
  const result: NavEventType[] = [];

  const stack: any[] = [...(root?.children ?? [])]; 

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node) continue;

    if (node.type === NavMenuType.EVENT_TYPE && idSet.has(node.id?.toString())) {
      result.push(node as NavEventType);
    }

    if (Array.isArray(node.children)) {
      stack.push(...node.children);
    }
  }

  return result;
}



export function findEventTypesGroupById(eventTypes: NavEventType[], id: (string | number)): NavMenu[] {
  const navMenus: NavMenu[] = [];
  for (let eventType of eventTypes) {
    if (eventType?.children && navMenus.length == 0)
      eventType.children.forEach(child => {
        const parent = [new NavMenu(eventType.id, eventType.name,
          eventType.type as NavMenuType, [], {}, null, null),
        new NavMenu(child.id, child.name, child.type as NavMenuType)]

        if (child.type == NavMenuType.GROUP && id == child?.id?.toString()) {
          if (child?.children) {
            child.children.forEach((son: any) => {
              let countryCode = null
              // let m
              if (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE) countryCode = son?.countryCode
              //  if(son)
              navMenus.push(new NavMenu(son.id, son.name, son.type, parent
                , {}, null, countryCode
              )
              )
            })
          }
        }
      });
  }
  return navMenus;
}




export function getActiveMarketIds(events) {
  const eventTypes = events?.length ? events : [events]
  const navMenus: NavMenu[] = [];
  const marketIds: string[] = [];
  for (let eventType of eventTypes) {
    if (eventType?.children && navMenus.length == 0)
      eventType.children.forEach((child: any) => {

        const findMarket = (son,) => {
          if (son?.children) {
            son.children.forEach((baby: any) => {

              if (baby.type == NavMenuType.MARKET) {
                if (marketIds.filter(p => p == baby.id)?.length == 0 && isValidDateWithinDays(baby?.marketStartTime))
                  marketIds.push(baby.id)
              }
              else if (baby?.children)
                findMarket(baby)

            })

          }
        }

        findMarket(child)

      });
  }
  return marketIds;
}






export function findEventsOfMarket(eventTypes, marketId) {
  let events = [];

  for (let eventType of eventTypes) {
    if (eventType?.children) {
      for (let child of eventType.children) {
        const findMarket = (son, parentEvents = []) => {
          if (son?.children) {
            for (let baby of son.children) {
              let currentEvents = [...parentEvents];
              if (baby?.type === NavMenuType.EVENT || baby?.type === NavMenuType.RACE) {
                currentEvents.push(baby);
              }
              if (baby.id === marketId) {
                events.push(...currentEvents);
                return true;
              }
              if (baby?.children && findMarket(baby, currentEvents)) {
                return true;
              }
            }
          }
          return false;
        };

        let initialEvents = [];
        if (child?.type === NavMenuType.EVENT || child?.type === NavMenuType.RACE) {
          initialEvents.push(child);
        }

        if (findMarket(child, initialEvents)) {
          return events;
        }
      }
    }
  }
  return events;
}

function renameNavRaceMarketName(MarketType:string) {
  switch (MarketType) {

    case 'FORECAST':
      return 'Forecast';
    case 'PLACE':
      return "To Be Placed";  
    case 'WIN':
      return "Win";
      default:
      return MarketType;
  }

}



export function findGroupEventMarket(eventTypes: NavEventType[], value: (string | number), isMarket = false, getFixtures = false, byId = true): NavMenu[] {
  let isRace = false
  if (byId) isRace = !Number.isInteger(Number(value))
  let navMenus: NavMenu[] = [];
  for (let eventType of eventTypes) {
    if (eventType?.children && navMenus.length == 0)
      eventType.children.forEach((child: any) => {


        const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, []),
        new NavMenu(child.id, child.name, child.type as NavMenuType, [], {}, null, child.countryCode

        )]

        {
          const findMarket = (son, parentparms) => {
            let parent = parentparms;
            if (!parentparms.find(m => m.id == son.id))
              parent = [...parent, new NavMenu(son.id, son.name, son.type, [], {}, null, son?.countryCode)]
            if (son?.children && (byId ? son.id == value : son?.name == value)) {

              son.children.forEach((baby: any) => {

                if (baby.type == NavMenuType.MARKET) {
                  const { betfair } = configuration;
                  if (!isMarket || betfair.disabledMarkets.includes(baby.name)) return
                  if (isValidDateWithinDays(baby?.marketStartTime)) {
                    if (isRace) {

                      const events = searchEventNav(eventTypes, Math.floor(Number(value)).toString());
                      const race = searchEventNav(eventTypes, value.toString()) || []
                      const raceParent = events?.length > 0 ? [...events[0].parents, { ...events[0], parents: [] }, { ...race[0], parents: [] }] : [];
                      const MarketName= renameNavRaceMarketName(baby. marketType)
                      navMenus.push(new NavMenu(baby.id,   MarketName, baby.type, raceParent, {}, baby.numberOfWinners))
                      //  navMenus.push(new NavMenu(son.id, name, son.type,  raceParent, { "FIXTURES": [getFixtureAlias(parentMain[0])] }, null, son?.countryCode, NavMetaGroupType.FIXTURES, son.startTime))
                    }
                    else
                      navMenus.push(new NavMenu(baby.id, baby.name, baby.type, parent, {}, baby.numberOfWinners))

                  }
                }
                else if (baby.type == NavMenuType.EVENT) {

                  if (checkIdEventMarket(baby) && validateTime2(baby))
                    navMenus.push(new NavMenu(baby.id, baby.name, baby.type, findUniqueNavMenusById(parent), {}, baby.numberOfWinners))

                }
                else {
                  if (!getFixtures)
                    if (validateTime2(baby))
                      navMenus.push(new NavMenu(baby.id, baby.name, baby.type, findUniqueNavMenusById(parent), {}, baby.numberOfWinners))
                }

              })
              return navMenus;
            } else {

              if (son?.children) {
                let countryCode = null
                if (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE) countryCode = son?.countryCode
                if (!parent.find(m => m.id == son.id))
                  parent.push(new NavMenu(son.id, son.name, son.type, [], {}, null, countryCode))
                son.children.forEach((baby: any) => {

                  findMarket(baby, parent)
                })

              }
            }
          }

          findMarket(child, parentMain)
        }
      });
  }
  if (isMarket) {
    const matchOddsIndex = navMenus?.findIndex(menu => menu?.name === "Match Odds");

    if (matchOddsIndex !== -1) {
      const [matchOddsMenu] = navMenus?.splice(matchOddsIndex, 1);
      navMenus.unshift(matchOddsMenu);
    }
    const winnerIndex = navMenus?.findIndex(menu => menu?.name === "Winner");
    if (winnerIndex !== -1) {
      const [WinnerMenu] = navMenus?.splice(winnerIndex, 1);
      navMenus.unshift(WinnerMenu);
    }
    const overUnderMenus = navMenus?.filter(menu => menu?.name.includes("Over/Under"));
    navMenus = navMenus?.filter(menu => !menu.name.includes("Over/Under"));
    navMenus.splice(1, 0, ...overUnderMenus);
    const correctScoreIndex = navMenus?.findIndex(menu => menu?.name === "Correct Score");
    if (correctScoreIndex !== -1) {
      const [correctScoreMenu] = navMenus.splice(correctScoreIndex, 1);
      navMenus.splice(1 + overUnderMenus.length, 0, correctScoreMenu);
    }
    const doubleChanceIndex = navMenus?.findIndex(menu => menu?.name === "Double Chance");
    if (doubleChanceIndex !== -1) {
      const [doubleChanceMenu] = navMenus?.splice(doubleChanceIndex, 1);
      const correctScorePosition = navMenus?.findIndex(menu => menu?.name === "Correct Score");
      navMenus.splice(correctScorePosition + 1, 0, doubleChanceMenu);
    }
    // navMenus = navMenus?.filter(p => p?.name != "Asian Handicap")
  }

  return navMenus;
}


export interface EventNavResult {
  event: { id: string; name: string } | null;
  // marketIds: string[];
  parent: { id: string | number; name: string } | null;
}

export function findNavEvent(eventTypes: NavEventType[], id: string | number): EventNavResult {
  let event: { id: string; name: string } | null = null;
  let parent: { id: string; name: string } | null = null;

  for (let eventType of eventTypes) {
    if (eventType?.children) {
      eventType.children.forEach((child: any) => {
        const findEvent = (son: any) => {
          if (son.id == id && (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE)) {
            {
              event = { id: son.id, name: son.name };
              parent = { id: eventType.id, name: eventType.name };
            }
          } else {
            if (son?.children) {
              son.children.forEach((baby: any) => {
                findEvent(baby);
              });
            }
          }
        };

        findEvent(child);
      });
    }
  }
  return event ? { event, parent } : null;
}








export function fliterSports(events: NavEventType[]) {
  return events.reduce((acc, eventType) => {
    acc.push(eventType)

    return acc;
  }, [] as any[])


}



export function searchEventParent(
  eventTypes: NavEventType[],
  marketEvents: MarketEvent[],
  sportTypeIds?
): EventNavGroupResult[] {
  let events: EventNavGroupResult[] = [];
  const marketEvetIds = marketEvents.map(m => m.id);
  const eventTypeFiltered = sportTypeIds?.length > 0 ? eventTypes.filter(p => sportTypeIds?.includes(p.id)) : eventTypes;

  for (let eventType of eventTypeFiltered) {
    if (eventType?.children) {
      const findEvent = (son: any, parents, parentIds: string[]) => {
        if (marketEvetIds.includes(son.id) && (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE)) {
          // When an event is found, create a new parents object and parentIds array
          let specificParents = parents;
          let specificParentIds = [...parentIds];
          const eventNavGroupResult = new EventNavGroupResult();

          let competitionEvent;
          const parentValues = Object.values(parents);

          if (parentValues?.length == 2) {
            competitionEvent = parentValues[parentValues.length - 1]; // Take the last element
          } else if (parentValues.length > 2) {
            competitionEvent = parentValues[parentValues.length - 2]; // Take the second-to-last element
          }
          const competitionName = competitionEvent?.name?.trim();
          eventNavGroupResult.id = son.id;
          eventNavGroupResult.name = son.name;
          eventNavGroupResult.navEntryType = son?.type == NavMenuType.EVENT ? NavMenuType.EVENT : NavMenuType.RACE;
          eventNavGroupResult.venue = marketEvents.find(event => event.id == son.id)?.venue ?? null;
          eventNavGroupResult.competitionName = competitionName;
          eventNavGroupResult.startTime = marketEvents.find(event => event.id == son.id)?.openDate;
          eventNavGroupResult.parentIds = specificParentIds;
          eventNavGroupResult.parents = specificParents;
          events.push(eventNavGroupResult);
        } else {
          if (son?.children) {
            son.children.forEach((baby: any) => {
              let childParents = { ...parents };
              let childParentIds = [...parentIds];

              if (!childParentIds.includes(son.id)) childParentIds.push(son.id);
              if (!childParents[son.id]) {
                childParents[son.id] = {
                  id: son.id,
                  name: son?.name,
                  venue: son?.venue,
                  startTime: son?.startTime,
                  navEntryType: son?.type,
                  parents: [],
                  parentIds: [],
                };
              }

              findEvent(baby, childParents, childParentIds);
            });
          }
        }
      };

      const initialParents: Record<string, EventNavGroupResult> = {
        [eventType.id]: {
          id: eventType.id,
          name: eventType.name,
          venue: null,
          navEntryType: eventType.type,
          parents: null,
          parentIds: [],
          startTime: null,
        },
      };
      const initialParentIds = [eventType.id];

      eventType.children.forEach((child: any) => {
        findEvent(child, initialParents, initialParentIds);
      });
    }
  }

  return events;
}








export function searchEventNav(
  eventTypes: NavEventType[],
  id: string
): NavMenu[] {
  const navMenus: NavMenu[] = [];

  for (let eventType of eventTypes) {
    if (eventType?.children) {
      const findEvent = (son: any, parents: NavMenu[], parentIds: string[]) => {
        if (son.id === id && (son?.type === NavMenuType.EVENT || son?.type === NavMenuType.RACE)) {
          // When an event is found, create a new parents array and push the found event to navMenus
          let specificParents = [...parents];
          let countryCode = son?.countryCode || null;

          navMenus.push(new NavMenu(son.id, son.name, son.type, specificParents, {}, null, countryCode));
        } else {
          if (son?.children) {
            son.children.forEach((baby: any) => {
              let childParents = [...parents];
              let childParentIds = [...parentIds];

              let countryCode = son?.countryCode || null;

              // Only add to childParents and childParentIds if not already included
              if (!childParentIds.includes(son.id)) {
                childParents.push(new NavMenu(son.id, son.name, son.type, [], {}, null, countryCode));
                childParentIds.push(son.id);
              }

              findEvent(baby, childParents, childParentIds);
            });
          }
        }
      };

      const initialParents = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])];
      const initialParentIds = [eventType.id];

      eventType.children.forEach((child: any) => {
        findEvent(child, initialParents, initialParentIds);
      });
    }
  }

  return navMenus;
}




const customOrder = [
  "Soccer",
  "Soccer - Fixtures",
  "Cricket",
  "Tennis",
  "Horse Racing",
  "Horse Racing - Today's Card",
  "Basketball",
  "Greyhound Racing",
  "Greyhound Racing - Today's Card",
];

// Function to sort NavMenu[] by custom order
export function sortNavMenuByName(navMenuList: NavMenu[], locale: string): NavMenu[] {
  const customOrderLocale = translateCustomOrder(customOrder, locale)
  return navMenuList.sort((a, b) => {
    const indexA = customOrderLocale.indexOf(a.name);
    const indexB = customOrderLocale.indexOf(b.name);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;

    return indexA - indexB;
  });
}





export function getSockerFixturesList(eventTypes: NavEventType[], id: (string | number), locale: string): NavMenu[] {
  const fixtureLocale = translateFixtures(locale);
  let fixturesList: string[] = [];
  for (let eventType of eventTypes) {
    if (eventType?.children && fixturesList.length == 0 && eventType.id == id)
      eventType.children.forEach((child: any) => {
        const findMarket = (son) => {
          if (son.name.includes("Fixtures") && validateTime(son)) {
            fixturesList.push(son.name)
          }
          else {
            if (son?.children) {
              son.children.forEach((baby: any) => {
                findMarket(baby)
              })
            }
          }
        }
        findMarket(child)
      });
  }
  return sortByDateString(Array.from(new Set(fixturesList))).map((m, i) =>
    new NavMenu(generateFixtureId(i), m, NavMenuType.GROUP, [SoccerFixturesEventType(locale)]
      , { fixtureLocal: [SoccerFixturesEventType(locale)] }, null, null
    )
  );

}


const getRaceAlias = (navMenu: NavMenu) => {
  return {
    id: navMenu.id,
    name: `${navMenu.name} - Today's Card`,
    type: NavMenuType.EVENT_TYPE,
    metaGroup: "FIXTURES",
    parents: [],
    aliases: {}
  }
}
export function findTodayRaceFixture(eventTypes: NavEventType[], id: string | number): NavMenu[] {
  const navMenus: NavMenu[] = [];
  const searchEventNavCache: Record<string, NavMenu[] | null> = {};

  const memoizedSearchEventNav = (raceId: string): NavMenu[] | null => {
    if (searchEventNavCache[raceId] !== undefined) {
      return searchEventNavCache[raceId];
    }
    const result = searchEventNav(eventTypes, raceId);
    searchEventNavCache[raceId] = result;
    return result;
  };

  for (const eventType of eventTypes) {
    if (eventType?.id !== id || !eventType.children || navMenus.length > 0) continue;

    const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])];

    const findMarket = (node: any, parentTrail: NavMenu[] = []) => {
      let trail = parentTrail;

      if (node.type !== NavMenuType.RACE) {
        trail = [...trail, new NavMenu(node.id, node.name, node.type, [], {}, null, node?.countryCode)];
      }

      if (node.type === NavMenuType.RACE && isTodayAndAfterNow(node.startTime)) {
        const raceId = Math.floor(Number(node.id)).toString();
        const events = memoizedSearchEventNav(raceId);
        const raceParent = events?.length ? [...events[0].parents, { ...events[0], parents: [] }] : [];
        const name = id === "4339" && events?.length ? events[0].name.split(" ")[0] : id=="7"? node?.venue: node.name;
        navMenus.push(
          new NavMenu(
            node.id,
            name,
            node.type,
            raceParent,
            { FIXTURES: [getRaceAlias(parentMain[0])] },
            null,
            node?.countryCode,
            NavMetaGroupType.FIXTURES,
            node.startTime
          )
        );
      } else if (node?.children?.length) {
        for (const child of node.children) {
          findMarket(child, trail);
        }
      }
    };

    for (const child of eventType.children) {
      findMarket(child, parentMain);
    }

    break;
  }

  return navMenus;
}




// export function findTodayRaceFixture(eventTypes: NavEventType[], id: (string | number)) {

//   let navMenus: NavMenu[] = [];
//   for (let eventType of eventTypes) {

//     if (eventType?.children && navMenus.length == 0 && eventType.id == id)
//       eventType.children.forEach((child: any) => {
//         const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])]

//         const findMarket = (son, parentparms = []) => {
//           let parent = parentparms;
//           if (son.type !== NavMenuType.RACE)
//             parent = [...parent, new NavMenu(son.id, son.name, son.type, [], {}, null, son?.countryCode)]
//           // if(son.type!==NavMenuType.RACE)
//           //  parent = [...parentparms, new NavMenu(son.id, son.name, son.type, [], {}, null, son?.countryCode)]
//           if (son?.type == NavMenuType.RACE && isTodayAndAfterNow(son.startTime)) {
//             const events = searchEventNav(eventTypes, Math.floor(Number(son.id)).toString())
//             const raceParent = events?.length > 0 ? [...events[0].parents, { ...events[0], parents: [] }] : []
//             const name = id == "4339" && events?.length > 0 ? events[0].name.split(" ")[0] : son.name
//             navMenus.push(new NavMenu(son.id, name, son.type, raceParent, { "FIXTURES": [getRaceAlias(parentMain[0])] }, null, son?.countryCode, NavMetaGroupType.FIXTURES, son.startTime))

//           } else {

//             if (son?.children) {
//               let countryCode = null
//               if (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE) { countryCode = son?.countryCode }
//               son.children.forEach((baby: any) => {
//                 //  if (!parent.filter(m => m.id == son.id&& son.type!==NavMenuType.RACE))

//                 findMarket(baby, parent)
//               })

//             }
//           }
//         }
//         findMarket(child, parentMain)

//       });
//   }

//   return navMenus


// }




export function getRaceGroup(eventTypes: NavEventType[], id: (string | number)) {
  let navMenus: NavMenu[] = [];
  for (let eventType of eventTypes) {

    if (eventType?.children && navMenus.length == 0 && eventType.id == id)
      eventType.children.forEach((child: any) => {
        const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])]

        const findMarket = (son, parentparms = []) => {
          let parent = parentparms;
          if (son.type !== NavMenuType.GROUP)
            parent = [...parent, new NavMenu(son.id, son.name, son.type, [], {}, null, son?.countryCode)]
          // if(son.type!==NavMenuType.RACE)
          //  parent = [...parentparms, new NavMenu(son.id, son.name, son.type, [], {}, null, son?.countryCode)]
          if (son?.type == NavMenuType.GROUP && validateTime2(son)) {
            navMenus.push(new NavMenu(son.id, son.name, son.type, parent, { "FORECAST": [parentMain[0]] }, null, son?.countryCode, NavMetaGroupType.FORECAST, son.startTime))

          } else {

            if (son?.children) {
              let countryCode = null
              if (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE) { countryCode = son?.countryCode }
              son.children.forEach((baby: any) => {
                //  if (!parent.filter(m => m.id == son.id&& son.type!==NavMenuType.RACE))

                findMarket(baby, parent)
              })

            }
          }
        }
        findMarket(child, parentMain)

      });
  }

  return navMenus


}





export function validateTime2(event: any): boolean {
  let isValid = false;
  const checkChildrenDeep = (children: any[]): boolean => {
    for (let child of children) {
      if (child.type === 'MARKET') {
        isValid = isValidDateWithinDays(child.marketStartTime);
        if (!isValid) return false;
      } else if (child.children) {
        return checkChildrenDeep(child.children);
      }
    }
    return true;
  };

  if (event.children)
    isValid = checkChildrenDeep(event.children);
  return isValid;
}


export function validateTime(node: NavEventType): boolean {
  const checkChildrenDeep = (children: any[]): boolean => {
    for (const child of children) {
      if (child.type === 'MARKET') {
        return isValidDateWithinDays(child.marketStartTime);
      }
      if (child.children && checkChildrenDeep(child.children)) {
        return true;
      }
    }
    return false;
  };
  return checkChildrenDeep(node.children);
}



export function getParentIds(
  eventTypes: NavEventType[],
  marketEvent: MarketEvent,
  sportTypeId?: string
): string[] {
  const marketEventId = marketEvent.id;
  const parentIds = new Set<string>();

  const filteredEventTypes = sportTypeId
    ? eventTypes.filter(event => event.id === sportTypeId)
    : eventTypes;

  for (const eventType of filteredEventTypes) {
    const stack: { node: any; path: string[] }[] = [];

    for (const child of eventType.children || []) {
      stack.push({ node: child, path: [eventType.id] });
    }

    while (stack.length > 0) {
      const { node, path } = stack.pop()!;

      // Match target node
      if (
        node.id === marketEventId &&
        (node.type === NavMenuType.EVENT || node.type === NavMenuType.RACE || node.type === NavMenuType.GROUP)
      ) {
        for (const id of path) {
          parentIds.add(id);
        }
        // Optional: break here if only one match is expected
        break;
      }

      // Add children to stack
      if (node.children?.length) {
        const newPath = [...path, node.id]; // Or mutate if safe
        for (const child of node.children) {
          stack.push({ node: child, path: newPath });
        }
      }
    }
  }

  return [...parentIds, marketEventId];
}











export const eventTypeFixturesMapping = {
  "2147483666": "7",
  "2147483647": "1",
  "2147483999": "4339"
};

export const SoccerFixturesEventType = (locale: string): NavMenu => {
  return {
    id: "2147483647",
    name: translateEventType("Soccer - Fixtures", locale),
    type: NavMenuType.EVENT_TYPE,
    metaGroup: "FIXTURES",
    parents: [],
    aliases: {}
  }
}
export const HorseRacingTodaysCardEventType = (locale: string): NavMenu => {
  return {
    id: "2147483666",
    name: translateEventType("Horse Racing - Today's Card", locale),
    type: NavMenuType.EVENT_TYPE,
    metaGroup: "FIXTURES",
    parents: [],
    aliases: {}
  }
}
export const GreyhoundRacingTodaysCardEventType = (locale: string): NavMenu => {
  return {
    id: "2147483999",
    name: translateEventType("Greyhound Racing - Today's Card", locale),
    type: NavMenuType.EVENT_TYPE,
    metaGroup: "FIXTURES",
    parents: [],
    aliases: {}
  }
}


export function sortNavMenusByEvent(navMenus: NavMenu[]): NavMenu[] {
  return navMenus.sort((a, b) => {
    if (a.type == NavMenuType.EVENT && b.type == NavMenuType.EVENT) {
      return a.name.localeCompare(b.name);
    }
    return 0;
  });
}
