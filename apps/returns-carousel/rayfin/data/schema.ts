import { AppMarker } from './AppMarker.js';
import { Bid } from './Bid.js';
import { DispositionLog } from './DispositionLog.js';
import { Person } from './Person.js';
import { ReturnItem } from './ReturnItem.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  ReturnItem: ReturnItem;
  Bid: Bid;
  DispositionLog: DispositionLog;
};

export const schema = [Person, AppMarker, ReturnItem, Bid, DispositionLog];
