import {create} from 'zustand';
import {localDate} from '../calculations';
/** In-memory view state survives screen remounts and is not employee data. */
export const useMatrixViewState=create<{anchor:string;search:string;department:string;setAnchor:(v:string)=>void;setSearch:(v:string)=>void;setDepartment:(v:string)=>void}>(set=>({anchor:localDate(),search:'',department:'',setAnchor:anchor=>set({anchor}),setSearch:search=>set({search}),setDepartment:department=>set({department})}));
