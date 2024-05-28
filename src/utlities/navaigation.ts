
import { EventType, NavMenu, NavMenuType } from "src/models";
import { NavEventType, NavMetaGroupType, Root } from "src/models/navigation";




function isNavMetaGroupType(str: string): NavMetaGroupType | null {
  const normalizedStr = str.toLowerCase();
  for (const key in NavMetaGroupType) {
    if (NavMetaGroupType.hasOwnProperty(key)) {
      const value = NavMetaGroupType[key as keyof typeof NavMetaGroupType].toLowerCase();
      if (normalizedStr.includes(value)) {
        return NavMetaGroupType[key as keyof typeof NavMetaGroupType];
      }
    }
  }
  return null;
}







export function convertEventTypeToNavMenu(eventType: NavEventType): NavMenu[] {

  const groupTypes: NavMenu[] = [];
  if (eventType?.children) {
    eventType?.children?.forEach(child => {
      if (child.type == NavMenuType.GROUP) {
        //  const metaGroup= isNavMetaGroupType(child.name)
        groupTypes.push(new NavMenu(child.id, child.name, child.type as NavMenuType,
          [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])], {}, null, null))
      }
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
  function traverse(node: any) {
    if (node?.children)
      node.children.forEach(child => {
        if (child.type == NavMenuType.EVENT_TYPE && ids.map(id => id.toString()).includes(child?.id?.toString())) {
          eventTypes.push(child as NavEventType);
        }
      });
  }
  traverse(root);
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



export function findEventTypesEventById(eventTypes: NavEventType[], id: (string | number)): NavMenu[] {
  const navMenus: NavMenu[] = [];
  for (let eventType of eventTypes) {
    if (eventType?.children && navMenus.length == 0)
      eventType.children.forEach(child => {

        if (child.type == NavMenuType.GROUP) {
          console.log(child)
          if (child?.children) {
            child.children.forEach((son: any) => {
              if (son.id == id) {
                const parentMain = [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, []),
                new NavMenu(child.id, child.name, child.type as NavMenuType,
                  [new NavMenu(eventType.id, eventType.name, eventType.type as NavMenuType, [])]
                )]
                const findMarket = (son, parent = []) => {
                  if (son?.children) {
                    son.children.forEach((baby: any) => {
                      if (baby.type == NavMenuType.MARKET) {
                        navMenus.push(new NavMenu(baby.id, baby.name, baby.type, parent, {}, baby.numberOfWinners))
                      }
                      else {
                        let countryCode = null
                        if (son?.type == NavMenuType.EVENT || son?.type == NavMenuType.RACE) countryCode = son?.countryCode
                        const newParent = [...parent, new NavMenu(son.id, son.name, son.type, parent, {}, null, countryCode)]
                        findMarket(baby, newParent)
                      }
                    })
                  }
                }
                if (son.type == NavMenuType.MARKET)
                  navMenus.push(new NavMenu(son.id, son.name, son.type, parentMain, {}, son.numberOfWinners))
                else findMarket(son, parentMain)
              }
            })
          }
        }
      });
  }
  return navMenus;
}






