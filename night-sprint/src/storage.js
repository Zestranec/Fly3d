import {initial} from './ledger.js';

export function store(debug, warn) {
  const key='night-sprint.1';
  let memory=initial();
  let persistent=!debug;
  try {
    if(persistent) localStorage.getItem(key);
  } catch { persistent=false; }
  if(!persistent && !debug) warn('Хранилище недоступно. Данные сохраняются только до перезагрузки.');
  function read() {
    if(!persistent) return memory;
    try {
      const data=JSON.parse(localStorage.getItem(key));
      return Number.isSafeInteger(data?.balance) && data.balance>=0 ? data : initial();
    } catch { return initial(); }
  }
  async function change(action) {
    const run=()=>{
      const next=action(read());
      if(persistent) localStorage.setItem(key,JSON.stringify(next));
      memory=next;
      return next;
    };
    return persistent && navigator.locks ? navigator.locks.request(key,run) : run();
  }
  return {read,change,key};
}
