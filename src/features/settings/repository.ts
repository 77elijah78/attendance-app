import * as Crypto from 'expo-crypto';
import type {DB} from '../../database/db';
import type {ScheduleSetting} from './schedule';
import {persistSchedule} from './storage';
export {getSchedule} from './storage';
export async function saveSchedule(db:DB,input:ScheduleSetting):Promise<void> {
  await persistSchedule(db,input,Crypto.randomUUID(),new Date().toISOString());
}
