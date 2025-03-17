
import { EventType, NavMenu, NavMenuType } from "src/models";
import { NavEventType, NavMetaGroupType, Root } from "src/models/navigation";
import { generateFixtureId, isToday, isValidDateWithinDays, sortByDateString } from ".";
import { EventNavGroupResult } from "src/models/eventNavGroup";
import { MarketEvent } from "src/betfair/dto/eventMarket.dto";
import { translateCustomOrder, translateEventType, translateFixtures, translateText } from "./customLocale";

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
  const eventTypes: NavEventType[] = [];

  // Early return if no children or no ids
  if (!root?.children || !ids.length) return eventTypes;

  // Convert ids to Set for O(1) lookup
  const idSet = new Set(ids.map(id => id.toString()));

  // Directly iterate over root's children without recursion
  for (const child of root.children) {
    if (child.type === NavMenuType.EVENT_TYPE && idSet.has(child?.id?.toString())) {
      eventTypes.push(child as NavEventType);
    }
  }

  return eventTypes;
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
  const eventTypes = events?.length ? events : [events];
  const marketIds = new Set<string>(); // Use Set for O(1) lookup and uniqueness

  // Early return if no events
  if (!eventTypes?.length) return [];

  for (const eventType of eventTypes) {
    if (!eventType?.children) continue;

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<any> = [child];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const node = stack.pop();

        if (!node?.children) continue;

        for (const baby of node.children) {
          if (baby.type === NavMenuType.MARKET) {
            if (isValidDateWithinDays(baby?.marketStartTime)) {
              marketIds.add(baby.id);
            }
          } else if (baby?.children) {
            stack.push(baby);
          }
        }
      }
    }
  }

  return Array.from(marketIds);
}






export function findEventsOfMarket(eventTypes, marketId) {
  if (!eventTypes?.length || !marketId) return [];

  const eventsIds = [];
  const targetMarketId = marketId.toString();

  for (const eventType of eventTypes) {
    if (!eventType?.children) continue;

    for (const child of eventType.children) {
      // Initialize events array for this child
      const initialEvents = [];
      if (child?.type === NavMenuType.EVENT || child?.type === NavMenuType.RACE) {
        initialEvents.push(child);
      }

      // Use a stack to avoid recursion
      const stack: Array<{ node: any, events: any[] }> = [
        { node: child, events: initialEvents }
      ];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;
      let marketFound = false;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE && !marketFound) {
        const { node, events } = stack.pop()!;

        if (!node?.children) continue;

        for (const baby of node.children) {
          // Create a copy of the current events array
          const currentEvents = [...events];

          // Add this node to events if it's an EVENT or RACE
          if (baby?.type === NavMenuType.EVENT || baby?.type === NavMenuType.RACE) {
            currentEvents.push(baby);
          }

          // Check if this is the target market
          if (baby.id === targetMarketId) {
            eventsIds.push(...currentEvents);
            marketFound = true;
            break;
          }

          // Add children to stack
          if (baby?.children) {
            stack.push({ node: baby, events: currentEvents });
          }
        }
      }

      // If market was found, return the events
      if (marketFound) {
        return eventsIds;
      }
    }
  }

  return eventsIds;
}




export function findGroupEventMarket(eventTypes: NavEventType[], value: (string | number), isMarket = false, getFixtures = false, byId = true): NavMenu[] {
  // Early return if no event types or no value
  if (!eventTypes?.length || value === undefined) return [];

  const isRace = byId ? !Number.isInteger(Number(value)) : false;
  const navMenus: NavMenu[] = [];
  const targetValue = value.toString();

  for (const eventType of eventTypes) {
    if (!eventType?.children || navMenus.length > 0) continue;

    for (const child of eventType.children) {
      // Create initial parent array
      // Create initial parent array with type safety for countryCode
      const parentMain = [
        new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, []),
        new NavMenu(
          child.id,
          child.name,
          child.type as NavMenuType,
          [],
          {},
          null,
          // Only use countryCode if it's an EVENT or RACE
          (child.type === NavMenuType.EVENT || child.type === NavMenuType.RACE) ? child.countryCode : null
        )
      ];

      // Use a stack to avoid recursion
      const stack: Array<{ node: any, parent: NavMenu[] }> = [
        { node: child, parent: [...parentMain] }
      ];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;
      let targetNodeFound = false;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE && !targetNodeFound) {
        const { node, parent } = stack.pop()!;

        // Check if this is the target node
        const isTargetNode = byId ? node.id == targetValue : node?.name == targetValue;

        if (isTargetNode && node?.children) {
          // Process children of the target node
          for (const baby of node.children) {
            if (baby.type === NavMenuType.MARKET) {
              if (!isMarket) continue;

              if (isValidDateWithinDays(baby?.marketStartTime)) {
                if (isRace) {
                  const events = searchEventNav(eventTypes, Math.floor(Number(value)).toString());
                  const race = searchEventNav(eventTypes, value.toString()) || [];
                  const raceParent = events?.length > 0
                    ? [...events[0].parents, { ...events[0], parents: [] }, { ...race[0], parents: [] }]
                    : [];

                  navMenus.push(new NavMenu(
                    baby.id,
                    baby.name,
                    baby.type,
                    raceParent,
                    {},
                    baby.numberOfWinners
                  ));
                } else {
                  navMenus.push(new NavMenu(
                    baby.id,
                    baby.name,
                    baby.type,
                    parent,
                    {},
                    baby.numberOfWinners
                  ));
                }
              }
            } else if (baby.type === NavMenuType.EVENT) {
              if (checkIdEventMarket(baby) && validateTime2(baby)) {
                navMenus.push(new NavMenu(
                  baby.id,
                  baby.name,
                  baby.type,
                  findUniqueNavMenusById(parent),
                  {},
                  baby.numberOfWinners
                ));
              }
            } else {
              if (!getFixtures && validateTime2(baby)) {
                navMenus.push(new NavMenu(
                  baby.id,
                  baby.name,
                  baby.type,
                  findUniqueNavMenusById(parent),
                  {},
                  baby.numberOfWinners
                ));
              }
            }
          }

          targetNodeFound = true;
          break;
        }

        // Process children if not target node
        if (node?.children && !targetNodeFound) {
          // Create updated parent array for children
          for (const baby of node.children) {
            let updatedParent = [...parent];

            // Add current node to parent if not already included
            if (!parent.find(m => m.id === node.id)) {
              // Only EVENT and RACE types have countryCode
              const countryCode = (node?.type === NavMenuType.EVENT || node?.type === NavMenuType.RACE)
                ? node?.countryCode
                : null;

              updatedParent.push(new NavMenu(
                node.id,
                node.name,
                node.type,
                [],
                {},
                null,
                countryCode
              ));
            }

            stack.push({ node: baby, parent: updatedParent });
          }
        }
      }
    }
  }

  // Sort menus if they are markets
  if (isMarket && navMenus.length > 0) {
    // Match Odds first
    const matchOddsIndex = navMenus.findIndex(menu => menu?.name === "Match Odds");
    if (matchOddsIndex !== -1) {
      const [matchOddsMenu] = navMenus.splice(matchOddsIndex, 1);
      navMenus.unshift(matchOddsMenu);
    }

    // Winner second
    const winnerIndex = navMenus.findIndex(menu => menu?.name === "Winner");
    if (winnerIndex !== -1) {
      const [winnerMenu] = navMenus.splice(winnerIndex, 1);
      navMenus.unshift(winnerMenu);
    }

    // Over/Under menus after Winner or Match Odds
    const overUnderMenus = navMenus.filter(menu => menu?.name.includes("Over/Under"));
    const filteredMenus = navMenus.filter(menu => !menu.name.includes("Over/Under"));
    navMenus.splice(0, navMenus.length, ...filteredMenus);
    navMenus.splice(1, 0, ...overUnderMenus);

    // Correct Score after Over/Under
    const correctScoreIndex = navMenus.findIndex(menu => menu?.name === "Correct Score");
    if (correctScoreIndex !== -1) {
      const [correctScoreMenu] = navMenus.splice(correctScoreIndex, 1);
      navMenus.splice(1 + overUnderMenus.length, 0, correctScoreMenu);
    }

    // Double Chance after Correct Score
    const doubleChanceIndex = navMenus.findIndex(menu => menu?.name === "Double Chance");
    if (doubleChanceIndex !== -1) {
      const [doubleChanceMenu] = navMenus.splice(doubleChanceIndex, 1);
      const correctScorePosition = navMenus.findIndex(menu => menu?.name === "Correct Score");
      navMenus.splice(correctScorePosition + 1, 0, doubleChanceMenu);
    }
  }

  return navMenus;
}


export interface EventNavResult {
  event: { id: string; name: string } | null;
  // marketIds: string[];
  parent: { id: string | number; name: string } | null;
}

export function findNavEvent(eventTypes: NavEventType[], id: string | number): EventNavResult {
  if (!eventTypes?.length || !id) return null;

  const targetId = id.toString();
  let event: { id: string; name: string } | null = null;
  let parent: { id: string; name: string } | null = null;

  for (const eventType of eventTypes) {
    if (!eventType?.children) continue;

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<any> = [child];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;
      let found = false;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE && !found) {
        const node = stack.pop();

        // Check if this is the target node
        if (node.id == targetId &&
          (node.type === NavMenuType.EVENT || node.type === NavMenuType.RACE)) {
          event = { id: node.id, name: node.name };
          parent = { id: eventType.id, name: eventType.name };
          found = true;
          break;
        }

        // Add children to stack
        if (node?.children) {
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push(node.children[i]);
          }
        }
      }

      if (found) break;
    }

    if (event) break;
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
  // Early return if no event types or market events
  if (!eventTypes?.length || !marketEvents?.length) return [];

  const events: EventNavGroupResult[] = [];
  const marketEventIds = new Set(marketEvents.map(m => m.id));

  // Create a map for quick lookup of market events by ID
  const marketEventMap = new Map<string, MarketEvent>();
  marketEvents.forEach(event => marketEventMap.set(event.id, event));

  // Filter event types if sportTypeIds is provided
  const eventTypeFiltered = sportTypeIds?.length > 0
    ? eventTypes.filter(p => sportTypeIds.includes(p.id))
    : eventTypes;

  for (const eventType of eventTypeFiltered) {
    if (!eventType?.children) continue;

    for (const child of eventType.children) {
      // Initialize stack with child node and initial parents/parentIds
      const initialParent: EventNavGroupResult = {
        id: eventType.id,
        name: eventType.name,
        venue: null,
        navEntryType: eventType.type,
        parents: [],
        parentIds: [],
        startTime: null,
      };

      const initialParents: Record<string, EventNavGroupResult>[] = [
        { [eventType.id]: initialParent }
      ];

      const stack: Array<{
        node: any,
        parents: Record<string, EventNavGroupResult>[],
        parentIds: string[]
      }> = [{
        node: child,
        parents: initialParents,
        parentIds: [eventType.id]
      }];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const { node, parents, parentIds } = stack.pop()!;

        // Check if this node is a target event
        if (marketEventIds.has(node.id) &&
          (node.type === NavMenuType.EVENT || node.type === NavMenuType.RACE)) {

          // Create result object
          const eventNavGroupResult = new EventNavGroupResult();

          // Find competition event (similar to original logic)
          let competitionEvent;
          const parentValues = Object.values(parents[0] || {});

          if (parentValues?.length === 2) {
            competitionEvent = parentValues[parentValues.length - 1];
          } else if (parentValues.length > 2) {
            competitionEvent = parentValues[parentValues.length - 2];
          }

          const competitionName = competitionEvent?.name?.trim();
          const marketEvent = marketEventMap.get(node.id);

          // Set properties
          eventNavGroupResult.id = node.id;
          eventNavGroupResult.name = node.name;
          eventNavGroupResult.navEntryType = node.type === NavMenuType.EVENT
            ? NavMenuType.EVENT
            : NavMenuType.RACE;
          eventNavGroupResult.venue = marketEvent?.venue ?? null;
          eventNavGroupResult.competitionName = competitionName;
          eventNavGroupResult.startTime = marketEvent?.openDate;
          eventNavGroupResult.parentIds = [...parentIds];
          eventNavGroupResult.parents = parents;

          events.push(eventNavGroupResult);
        }

        // Process children
        if (node?.children) {
          for (let i = node.children.length - 1; i >= 0; i--) {
            const baby = node.children[i];

            // Create new parents and parentIds for this child
            const childParents = [...parents];
            const childParentIds = [...parentIds];

            // Add current node to parents if not already included
            if (!childParentIds.includes(node.id)) {
              childParentIds.push(node.id);

              const newParentEntry: Record<string, EventNavGroupResult> = {
                [node.id]: {
                  id: node.id,
                  name: node?.name,
                  venue: node?.venue,
                  startTime: node?.startTime,
                  navEntryType: node?.type,
                  parents: [],
                  parentIds: [],
                }
              };

              childParents.push(newParentEntry);
            }

            // Add to stack
            stack.push({
              node: baby,
              parents: childParents,
              parentIds: childParentIds
            });
          }
        }
      }
    }
  }

  return events;
}








export function searchEventNav(
  eventTypes: NavEventType[],
  id: string
): NavMenu[] {
  const navMenus: NavMenu[] = [];

  // Early return if no id or no event types
  if (!id || !eventTypes?.length) return navMenus;

  const targetId = id.toString();

  for (const eventType of eventTypes) {
    if (!eventType?.children) continue;

    const initialParent = new NavMenu(
      eventType.id,
      eventType.name,
      eventType.type as NavMenuType,
      []
    );

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<{
        node: any,
        parents: NavMenu[],
        parentIds: Set<string>
      }> = [{
        node: child,
        parents: [initialParent],
        parentIds: new Set([eventType.id])
      }];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const { node, parents, parentIds } = stack.pop()!;

        // Check if this is the target node
        if (node.id === targetId &&
          (node.type === NavMenuType.EVENT || node.type === NavMenuType.RACE)) {

          const countryCode = node?.countryCode || null;
          navMenus.push(new NavMenu(
            node.id,
            node.name,
            node.type,
            [...parents], // Create a copy to avoid reference issues
            {},
            null,
            countryCode
          ));
          continue; // No need to process children of a found node
        }

        // Process children
        if (node?.children) {
          // Only add current node to parents if not already included
          let updatedParents = [...parents];
          let updatedParentIds = new Set(parentIds);

          if (!parentIds.has(node.id)) {
            const countryCode = node?.countryCode || null;
            updatedParents.push(new NavMenu(
              node.id,
              node.name,
              node.type,
              [],
              {},
              null,
              countryCode
            ));
            updatedParentIds.add(node.id);
          }

          // Add children to stack in reverse order to maintain original processing order
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push({
              node: node.children[i],
              parents: updatedParents,
              parentIds: updatedParentIds
            });
          }
        }
      }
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
  const fixturesList: Set<string> = new Set();

  // Early return if no event types or no id
  if (!eventTypes?.length || !id) return [];

  for (const eventType of eventTypes) {
    if (!eventType?.children || eventType.id != id) continue;

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<any> = [child];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const node = stack.pop();

        // Check if this is a fixture node
        if (node.name?.includes("Fixtures") && validateTime(node)) {
          fixturesList.add(node.name);
        }

        // Add children to stack
        if (node?.children) {
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push(node.children[i]);
          }
        }
      }
    }
  }

  // Sort and convert to NavMenu objects
  return sortByDateString(Array.from(fixturesList)).map((m, i) =>
    new NavMenu(
      generateFixtureId(i),
      m,
      NavMenuType.GROUP,
      [SoccerFixturesEventType(locale)],
      { fixtureLocal: [SoccerFixturesEventType(locale)] },
      null,
      null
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



export function findTodayRaceFixture(eventTypes: NavEventType[], id: (string | number)) {
  const navMenus: NavMenu[] = [];

  // Early return if no event types or no id
  if (!eventTypes?.length || !id) return navMenus;

  for (const eventType of eventTypes) {
    if (!eventType?.children || eventType.id != id || navMenus.length > 0) continue;

    const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])];

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<{ node: any, parent: NavMenu[] }> = [
        { node: child, parent: [...parentMain] }
      ];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const { node, parent } = stack.pop()!;

        // Check if this is a race node for today
        if (node.type === NavMenuType.RACE && isToday(node.startTime)) {
          const events = searchEventNav(eventTypes, Math.floor(Number(node.id)).toString());
          const raceParent = events?.length > 0
            ? [...events[0].parents, { ...events[0], parents: [] }]
            : [];

          const name = id == "4339" && events?.length > 0
            ? events[0].name.split(" ")[0]
            : node.name;

          navMenus.push(new NavMenu(
            node.id,
            name,
            node.type,
            raceParent,
            { "FIXTURES": [getRaceAlias(parentMain[0])] },
            null,
            node?.countryCode,
            NavMetaGroupType.FIXTURES,
            node.startTime
          ));
          continue;
        }

        // Process children
        if (node?.children) {
          // Create parent array for children
          let updatedParent = [...parent];

          // Add current node to parent if it's not a RACE
          if (node.type !== NavMenuType.RACE) {
            updatedParent.push(new NavMenu(
              node.id,
              node.name,
              node.type,
              [],
              {},
              null,
              node?.countryCode
            ));
          }

          // Add children to stack in reverse order to maintain original processing order
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push({
              node: node.children[i],
              parent: updatedParent
            });
          }
        }
      }
    }
  }

  return navMenus;
}




export function getRaceGroup(eventTypes: NavEventType[], id: (string | number)) {
  const navMenus: NavMenu[] = [];

  // Early return if no event types or no id
  if (!eventTypes?.length || !id) return navMenus;

  for (const eventType of eventTypes) {
    if (!eventType?.children || eventType.id != id || navMenus.length > 0) continue;

    const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])];

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<{ node: any, parent: NavMenu[] }> = [
        { node: child, parent: [...parentMain] }
      ];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const { node, parent } = stack.pop()!;

        // Check if this is a GROUP node with valid time
        if (node.type === NavMenuType.GROUP && validateTime2(node)) {
          navMenus.push(new NavMenu(
            node.id,
            node.name,
            node.type,
            parent,
            { "FORECAST": [parentMain[0]] },
            null,
            node?.countryCode,
            NavMetaGroupType.FORECAST,
            node.startTime
          ));
          continue;
        }

        // Process children
        if (node?.children) {
          // Create parent array for children
          let updatedParent = [...parent];

          // Add current node to parent if it's not a GROUP
          if (node.type !== NavMenuType.GROUP) {
            const countryCode = node?.type === NavMenuType.EVENT || node?.type === NavMenuType.RACE
              ? node?.countryCode
              : null;

            updatedParent.push(new NavMenu(
              node.id,
              node.name,
              node.type,
              [],
              {},
              null,
              countryCode
            ));
          }

          // Add children to stack in reverse order to maintain original processing order
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push({
              node: node.children[i],
              parent: updatedParent
            });
          }
        }
      }
    }
  }

  return navMenus;
}





export function validateTime2(event: any): boolean {
  if (!event?.children) return false;

  let isValid = false;

  // Use a stack to avoid recursion
  const stack: Array<any> = [...event.children];

  // Limit stack size to prevent memory issues
  const MAX_STACK_SIZE = 1000;

  while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
    const node = stack.pop();

    if (node.type === 'MARKET') {
      isValid = isValidDateWithinDays(node.marketStartTime);
      if (!isValid) return false;
    } else if (node?.children) {
      // Add children to stack
      for (const child of node.children) {
        stack.push(child);
      }
    }
  }

  return isValid;
}

export function validateTime(node: NavEventType): boolean {
  if (!node?.children) return false;

  // Use a stack to avoid recursion
  const stack: Array<any> = [...node.children];

  // Limit stack size to prevent memory issues
  const MAX_STACK_SIZE = 1000;

  while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
    const child = stack.pop();

    if (child.type === 'MARKET') {
      if (isValidDateWithinDays(child.marketStartTime)) {
        return true;
      }
    } else if (child?.children) {
      // Add children to stack
      for (const grandchild of child.children) {
        stack.push(grandchild);
      }
    }
  }

  return false;
}



export function getParentIds(
  eventTypes: NavEventType[],
  marketEvent: MarketEvent,
  sportTypeId?: string
): string[] {
  // Use a Set for unique IDs
  const parentIds = new Set<string>();
  const marketEventId = marketEvent.id;

  // Early return if no event types or no market event
  if (!eventTypes?.length || !marketEventId) {
    return marketEvent?.id ? [marketEvent.id] : [];
  }

  // Filter event types once
  const filteredEventTypes = sportTypeId
    ? eventTypes.filter(event => event.id === sportTypeId)
    : eventTypes;

  // Use an iterative approach with a stack
  for (const eventType of filteredEventTypes) {
    if (!eventType.children) continue;

    for (const child of eventType.children) {
      // Use a stack to avoid recursion
      const stack: Array<{ node: any, path: string[] }> = [
        { node: child, path: [eventType.id] }
      ];

      // Limit stack size to prevent memory issues
      const MAX_STACK_SIZE = 1000;

      while (stack.length > 0 && stack.length < MAX_STACK_SIZE) {
        const { node, path } = stack.pop()!;

        // Check if this is the target node
        if (node.id == marketEventId &&
          (node.type == NavMenuType.EVENT ||
            node.type == NavMenuType.RACE ||
            node.type == NavMenuType.GROUP)) {
          // Add all path IDs to the set
          path.forEach(id => parentIds.add(id));
        }

        // Add children to stack
        if (node.children && node.children.length > 0) {
          // Reuse the path array for all children
          const newPath = [...path, node.id];
          for (let i = node.children.length - 1; i >= 0; i--) {
            stack.push({ node: node.children[i], path: newPath });
          }
        }
      }
    }
  }

  // Add the market event ID and return
  parentIds.add(marketEvent?.id);
  return Array.from(parentIds);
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
