// Design/scene checks must not depend on the owner's locally published records.
// The admin suite exercises real persistence and publishing on its own server.
export function useEmptyPublishedArchive(page){
 const chapters=Object.fromEntries(['year-1','year-2','year-3','year-4','ojt','about'].map(id=>[id,{projects:[],memories:[],reflections:[],about:null}]));
 return page.route('**/api/content',route=>route.fulfill({json:{chapters}}));
}
