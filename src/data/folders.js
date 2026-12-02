// Editable archive content. The chapter pages and their routes remain independent.
export const folders = [
  {id:'year1',label:'1ST YEAR',number:'01',color:'#DDA640',heading:'The beginning.',description:'First classes, new friendships, and the foundations of my college journey.'},
  {id:'year2',label:'2ND YEAR',number:'02',color:'#86BCDB',heading:'Finding my rhythm.',description:'A space for new skills, academic projects, and lessons learned along the way.'},
  {id:'year3',label:'3RD YEAR',number:'03',color:'#23375F',heading:'Learning by doing.',description:'Coursework, collaboration, and hands-on experiences that shaped my growth.'},
  {id:'year4',label:'4TH YEAR',number:'04',color:'#EDE1C6',heading:'The final chapter.',description:'Capstone work, final milestones, and preparing for the next chapter after college.'},
  {id:'ojt',label:'OJT',number:'05',color:'#B84A38',heading:'Into the real world.',description:'Internship experiences, practical tasks, workplace learning, and professional growth.'},
  {id:'about',label:'ABOUT ME',number:'06',color:'#A6B09A',heading:'A little about me.',description:'My interests, aspirations, personal story, and the person behind this college archive.'},
];
export const folderPoses = [
  [406,-502,-12,.15,-.15,.13],[708,-469,-32,.13,.12,-.06],[1010,-502,-19,.15,-.16,-.14],
  [419,-650,48,.12,.10,.10],[725,-642,72,.14,-.09,-.06],[1045,-652,62,.13,-.14,-.15],
];
// Keep the existing hash routes. Archive IDs are also used by saved UI/tests.
folders.forEach((folder,index)=>{folder.route=index<4?`year-${index+1}`:folder.id;});
export const folderIndexForRoute=id=>folders.findIndex(folder=>folder.route===id);
