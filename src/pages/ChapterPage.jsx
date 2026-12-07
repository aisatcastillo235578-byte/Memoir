import React from 'react';
import {chapters} from '../data/chapters.js';
import {folders} from '../data/folders.js';
import {safeUrl} from '../utils/safe-url.js';
import ProfileSections from '../components/archive/ProfileSections.jsx';
import ChapterArchivePage from './ChapterArchivePage.jsx';
import ProfileArchivePage from './ProfileArchivePage.jsx';
import usePublishedChapter from '../hooks/usePublishedChapter.js';
import '@fontsource/manrope/800.css';

function Accent({children}){const words=children.split(' '),last=words.pop();return <>{words.join(' ')} <em>{last}</em></>;}
function Images({images=[]}){return images.map(image=>{const src=safeUrl(image.src,{image:true});return src&&<figure key={src}><img src={src} alt={image.alt||''} loading="lazy" referrerPolicy="no-referrer"/>{image.caption&&<figcaption>{image.caption}</figcaption>}</figure>;});}

// Academic copy and optional project assets remain editable in src/data/chapters.js.
export default function ChapterPage({chapter:sourceChapter,onNavigate}){
 const chapter=usePublishedChapter(sourceChapter);
 return <>{(chapter.archiveError||chapter.archiveLoading)&&<p role="status" className="archive-connection-status">{chapter.archiveError||'Loading the archive…'}</p>}<ChapterContent chapter={chapter} onNavigate={onNavigate}/></>;
}
function ChapterContent({chapter,onNavigate}){
 if(/^year-/.test(chapter.id)||chapter.id==='ojt')return <ChapterArchivePage key={chapter.id} chapter={chapter} onNavigate={onNavigate} Images={Images}/>;
 if(chapter.id==='about'||chapter.id==='contact')return <ProfileArchivePage chapter={chapter} onNavigate={onNavigate}/>;
 const folder=folders.find(f=>f.route===chapter.id),collection=chapter.archive||{};
 const index=folders.indexOf(folder),number=folder?.number||chapter.number;
 const previous=index>0?folders[index-1]:null,next=index>=0?folders[index+1]:null;
 const isAbout=chapter.id==='about',isContact=chapter.id==='contact',isProfile=isAbout||isContact;
 const anchors=isContact?[['archive-contact','Contact details']]:isAbout?[['archive-profile','Student profile'],['archive-introduction','Introduction']]:[['archive-projects','Projects'],['archive-reflection','Reflection']];
 const jump=event=>{event.preventDefault();const target=event.currentTarget.closest('.chapter-content').querySelector(event.currentTarget.getAttribute('href'));target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
 return <div className="chapter-content editorial-page" style={{'--chapter-accent':folder?.color||'#E27657'}}>
  <div className="archive-toolbar" data-page-enter><span>Personal Archive <span className="archive-slash">/</span> Chapter {number}</span><div className="archive-tools"><button aria-label="Zoom Out" onClick={()=>onNavigate('home')}>Zoom Out <span aria-hidden="true">↙</span><span className="archive-slash">·</span> Home</button></div></div>
  <header className="editorial-hero" data-page-enter>
   <div className="editorial-hero-copy"><p className="archive-label">{number} / {folder?.label||chapter.label.toUpperCase()}</p><h1 tabIndex={-1}>{chapter.label}</h1><h2 className="editorial-subtitle"><Accent>{folder?.heading||chapter.title}</Accent></h2><p className="editorial-intro">{chapter.summary}</p>{chapter.draft&&<p className="chapter-draft"><strong>Draft {isAbout?'profile':'chapter'}</strong><span>{isAbout?'Personal details are still being prepared.':'Stories and project details are being reviewed. This chapter is not a final academic record.'}</span></p>}</div>
   <span className="archive-numeral" aria-hidden="true">{number}</span>
   <nav className="editorial-anchors" aria-label="Chapter sections">{anchors.map(([id,label])=><a href={`#${id}`} onClick={jump} key={id}>{label} <span aria-hidden="true">↗</span></a>)}<span>{chapter.tag}</span></nav>
  </header>
  {isProfile?<ProfileSections contact={isContact}/>:<>
  <section className="editorial-section" id="archive-projects" data-page-enter>
   <p className="archive-label">01 / PROJECTS & EXPLORATIONS</p><h2 className="editorial-heading">Work along the <em>way.</em></h2>
   {collection.projects?.length?<div className="editorial-gallery">{collection.projects.map((project,i)=><article className="editorial-project" key={project.id||i}><Images images={project.images}/><div className="project-caption"><span className="archive-label">PROJECT {String(i+1).padStart(2,'0')}</span><h3>{project.title}</h3><p>{project.description}</p>{project.technologies?.length>0&&<ul className="project-technologies">{project.technologies.map(tech=><li key={tech}>{tech}</li>)}</ul>}{safeUrl(project.url)&&<a href={safeUrl(project.url)} target="_blank" rel="noopener noreferrer">View project ↗</a>}</div></article>)}</div>:<div className="archive-empty"><span className="archive-label">AN OPEN SPACE IN THE ARCHIVE</span><p>Project descriptions and images will be added here.</p><span className="archive-draft">DRAFT</span></div>}
  </section>
  <section className="editorial-section" id="archive-reflection">
   <p className="archive-label">02 / REFLECTION & FIELD NOTES</p><h2 className="editorial-heading">More than the <em>coursework.</em></h2>
   <div className="editorial-reading"><h3 className="editorial-overview">{chapter.title}</h3>{chapter.sections.map((section,i)=><section className="editorial-note" key={section.title}><span className="archive-label">NOTE {String(i+1).padStart(2,'0')}</span><h3>{section.title}</h3><p>{section.body}</p><Images images={section.images}/></section>)}
   {['experiences','achievements','reflections','lessons'].map(key=>collection[key]?.length>0&&<section className="editorial-note" key={key}><h3>{{experiences:'Academic experiences',achievements:'Achievements',reflections:'Personal reflections',lessons:'Lessons learned'}[key]}</h3>{collection[key].map((entry,i)=><div key={entry.id||i}>{entry.title&&<h4>{entry.title}</h4>}<p>{typeof entry==='string'?entry:entry.body}</p><Images images={entry.images}/></div>)}</section>)}
   </div>
  </section>
  </>}
  <nav className="editorial-chapters" aria-label="Chapter navigation"><div>{previous&&<button onClick={()=>onNavigate(previous.route)}><span className="archive-label">← PREVIOUS CHAPTER</span><strong>{chapters.find(c=>c.id===previous.route)?.label}</strong></button>}</div><button className="archive-home" onClick={()=>onNavigate('home')}>Return to Home ↗</button><div>{next&&<button onClick={()=>onNavigate(next.route)}><span className="archive-label">NEXT CHAPTER →</span><strong>{chapters.find(c=>c.id===next.route)?.label}</strong></button>}</div></nav>
  <footer className="editorial-footer"><span>MEMOIR / PERSONAL ARCHIVE</span><span>{isContact?'Public contact details approved by the author.':'Personal photos and final stories will be added after review.'}</span></footer>
 </div>;
}
