export class EventNavGroupResult {
    id: string; 
    name: string;
    startTime:string | null;
    parentIds:string[];
    venue:string | null;
    parents: Record<string, EventNavGroupResult>[];
    navEntryType:string;
    competitionName?:string;

}