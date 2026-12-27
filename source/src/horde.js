// horde.js: жол бойындағы қосымша толқындар
import {lowEnd} from './core.js';
// әр топтың үшінші толқыны (GROUPS ретімен)
export const EXTRA=[
  ['minion','minion','minion'],['minion','rogue','minion'],
  ['rogue','minion','minion'],['brute','rogue','minion'],
  ['shaman','minion','rogue'],['brute','minion','rogue'],
  ['rogue','rogue','shaman','minion'],['brute','shaman','rogue','minion'],
  ['brute','rogue','rogue','shaman'],['brute','brute','shaman','rogue','rogue']];
// бір уақытта тірі жүретін жау саны: әлсіз ноутбук тежелмесін
export const CAP=lowEnd?5:7;
// толқын алдыңғысынан бір жау қалғанда не уақыты жеткенде басталады (с)
export const WAIT=[0,4.5,9];
