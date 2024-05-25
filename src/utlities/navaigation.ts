
import { BaseNode, NavEventType, Root } from "src/models/navigation";
import { NavMenu } from "src/models/NavMenu";

export function findEventTypeById(root: Root, ids: number[]): NavEventType | null {
  const searchNode = (node: any, id: number): BaseNode | null => {
    if (node.id === id) {
      return node;
    }
    if ('children' in node) {
      for (const child of node.children) {
        const found = searchNode(child, id);
        if (found) {
          return found;
        }
      }
    }
    return null;
  };

  let currentNode: BaseNode | null = root;
  for (const id of ids) {
    if (!currentNode || currentNode.type !== 'GROUP') {
      return null; // If the current node is not a group or is null, we can't proceed
    }
    currentNode = searchNode(currentNode, id);
    if (!currentNode) {
      return null; // If the node is not found, return null
    }
  }

  return currentNode && currentNode.type === 'EVENT_TYPE' ? (currentNode as NavEventType) : null;
}


export function convertEventTypeToNavMenu(eventType:NavEventType): NavMenu[] {

  const groupTypes:NavMenu[] = [];
  if(eventType?.children)
    {
      eventType?.children?.forEach(child=>{
        if (child.type == "GROUP")
        groupTypes.push( new NavMenu(child.id,child.name,child.type, [ new  NavMenu(eventType.id,eventType.name,eventType.type,[]) ]))
      })

    }
  return  groupTypes  ;
}


export function findEventTypesById(root: Root, ids: (string | number)[]): NavEventType[] {
  const eventTypes:NavEventType[] = [];
  function traverse(node: any) {
    if(node?.children)
      node.children.forEach(child => {
        if (child.type == 'EVENT_TYPE' && ids.map(id=>id.toString()).includes(child?.id?.toString())) {
          eventTypes.push(child as NavEventType);
        }
      });
  }
  traverse(root);
  return eventTypes;
}



export function findEventTypesGroupById( eventTypes: NavEventType[], id: (string | number)): NavMenu[] {
  const navMenus:NavMenu[] = [];
  for ( let eventType  of eventTypes)
    {
      if(eventType?.children &&  navMenus.length ==0)
        eventType.children.forEach(child => {
          if (child.type == "GROUP" && id==child?.id?.toString()) {
            if(child?.children)
              {
                  child .children.forEach((son:any)=> {
                      navMenus.push( new NavMenu(son.id,son.name,son.type, [ new  NavMenu(eventType.id,eventType.name,eventType.type,[]),
                      new  NavMenu(child.id,child .name,child.type,[])])
                                          )
                })
              }
          }
        });
    }
  return  navMenus;
}



