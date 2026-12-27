export function readRoute(){const [name,query]=(location.hash.slice(1)||'home').split('?');return{name,params:Object.fromEntries(new URLSearchParams(query||''))}}
export function go(name,params={}){const query=new URLSearchParams(params).toString();location.hash=name+(query?'?'+query:'')}
export function onRouteChange(callback){window.addEventListener('hashchange',callback)}
