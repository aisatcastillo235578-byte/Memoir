// This module evaluates before App.jsx captures its initial hash. History
// replaceState does not dispatch hashchange, so normalizing after App's import
// is too late for direct Vercel chapter URLs.
export function normalizeInitialRoute(location,history){
 const match=location.pathname.match(/^\/(home|year-[1-4]|ojt|about|contact|reflection)\/?$/);
 if(!location.hash&&match)history.replaceState(null,'',`/${location.search||''}#/${match[1]}`);
}
if(typeof window!=='undefined')normalizeInitialRoute(window.location,window.history);
