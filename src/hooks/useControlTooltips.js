import {useEffect} from 'react';
import {installControlTooltips} from '../lib/control-tooltips.js';
export function useControlTooltips(shell){
 useEffect(()=>{if(shell.current)return installControlTooltips(shell.current);},[shell]);
}
