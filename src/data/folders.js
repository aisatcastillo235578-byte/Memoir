import {chapterDesigns,chapterSubtitle} from './figma-design.js';
// Folder identity and poses stay stable; chapter copy comes from the page design.
export const folders = [
  {id:'year1',label:'1ST YEAR',number:'01',color:'#DDA640'},
  {id:'year2',label:'2ND YEAR',number:'02',color:'#86BCDB'},
  {id:'year3',label:'3RD YEAR',number:'03',color:'#23375F'},
  {id:'year4',label:'4TH YEAR',number:'04',color:'#EDE1C6'},
  {id:'ojt',label:'OJT',number:'05',color:'#B84A38'},
  {id:'about',label:'ABOUT ME',number:'06',color:'#A6B09A',heading:'A little about me.',description:'My interests, aspirations, personal story, and the person behind this college archive.'},
  {id:'contact',label:'CONTACT ME',number:'07',color:'#2DC653',heading:'Let’s connect.',description:'Have a question, an idea, or a project to share? I’d love to hear from you.'},
];
export const folderPoses = [
  [406,-502,-12,.15,-.15,.13],[708,-469,-32,.13,.12,-.06],[1010,-502,-19,.15,-.16,-.14],
  [390,-650,48,.12,.10,.10],[650,-642,72,.14,-.09,-.06],[910,-652,62,.13,-.14,-.15],
  [1170,-670,84,.13,-.12,-.15],
];
// Keep the existing hash routes. Archive IDs are also used by saved UI/tests.
folders.forEach((folder,index)=>{
 folder.route=index<4?`year-${index+1}`:folder.id;
 const design=chapterDesigns[folder.route];
 if(design)Object.assign(folder,{heading:design.title,subtitle:chapterSubtitle,description:design.intro});
});
export const folderIndexForRoute=id=>folders.findIndex(folder=>folder.route===id);
