import {store} from '../state.js';export const userApi={current:()=>store.get().user,update(changes){store.update(s=>Object.assign(s.user,changes))}};
