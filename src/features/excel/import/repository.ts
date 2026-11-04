import * as Crypto from 'expo-crypto';
import type {DB} from '../../../database/db';
import type {Existing,Preview} from './model';
import {commitImport} from './storage';
export async function existingEmployees(db:DB):Promise<Existing[]>{const rows=await db.getAllAsync<Omit<Existing,'isActive'>&{isActive:number}>('SELECT id,employeeCode,firstName,lastName,fatherName,nationalId,companyCode,bankAccount,phoneNumber,department,jobTitle,hireDate,notes,isActive,updatedAt FROM employees');return rows.map(r=>({...r,nationalId:r.nationalId??'',isActive:!!r.isActive}));}
export async function importEmployees(db:DB,rows:Preview[]){return commitImport(db,rows,()=>Crypto.randomUUID(),new Date().toISOString());}
