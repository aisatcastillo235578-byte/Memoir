import React from 'react';
import {folders} from '../data/folders.js';
import {chapterDesigns,chapterSubtitle} from '../data/figma-design.js';
import ProjectBrowser from '../components/archive/ProjectBrowser.jsx';
import {reflectionText} from '../utils/reflection.js';
import RichText from '../components/archive/RichText.jsx';
import '@fontsource/manrope/700.css';
import '../styles/year-four.css';
import '../styles/memoir-design.css';

export default function ChapterArchivePage({chapter,onNavigate}){
 const design=chapterDesigns[chapter.id],collection=chapter.archive||{},projects=collection.projects||[];
 const index=folders.findIndex(folder=>folder.route===chapter.id),previous=index>0?folders[index-1].route:'home',next=folders[index+1]?.route||'about';
 const folder=folders[index];
 const memories=(collection.memories||[]).map(memory=>({...memory,description:reflectionText(memory.body),images:[...(memory.images||[]),...(memory.body||[]).filter(block=>block.type==='image').map(block=>({src:'/media/'+block.imageId,alt:block.alt||''}))]}));
 const jump=event=>{event.preventDefault();event.currentTarget.closest('.chapter-content').querySelector(event.currentTarget.getAttribute('href'))?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
 return <div className="chapter-content editorial-page figma-year-page memoir-design-page" data-figma-node={design.node}>
  <div className="archive-toolbar" data-page-enter><span>Personal Archive / Chapter {chapter.number}</span><div className="archive-tools"><button aria-label="Zoom Out" onClick={()=>onNavigate('home')}>Zoom Out · Home</button></div></div>
  <header className="editorial-hero" data-page-enter>
   <div className="editorial-hero-copy"><p className="archive-label">{folder.number} / {folder.label}</p><h1 tabIndex={-1} aria-label={chapter.label}>{design.title}</h1><h2 className="editorial-subtitle"><em>{chapterSubtitle}</em></h2><p className="editorial-intro">{design.intro}</p></div>
   <nav className="editorial-anchors" aria-label="Chapter sections"><a href="#archive-projects" onClick={jump}>Projects <span aria-hidden="true">↗</span></a><a href="#archive-memories" onClick={jump}>Memories <span aria-hidden="true">&#8599;</span></a></nav>
  </header>
  <section className="year-work" aria-labelledby="year-work-heading" data-page-enter><p className="archive-label">01 / PROJECTS & EXPLORATIONS</p><h2 className="editorial-heading" id="year-work-heading">Work along the way.</h2>
   <div className="year-archive-board"><div className="year-board-heading"><span className="archive-label">AN OPEN SPACE IN THE ARCHIVE</span>{chapter.draft&&<span className="archive-draft">DRAFT</span>}</div>
    <section className="year-projects" id="archive-projects" aria-labelledby="year-projects-heading"><h3 className="year-field-label" id="year-projects-heading">Projects:</h3><ProjectBrowser projects={projects}/></section>
    <section className="year-memories" id="archive-memories" aria-labelledby="year-memories-heading"><h3 className="year-field-label" id="year-memories-heading">Memories:</h3><ProjectBrowser projects={memories} variant="memory"/></section>
    {collection.reflections?.length>0&&<section className="year-memories" aria-label="Published reflections"><h3 className="year-field-label">Reflections:</h3>{collection.reflections.map(entry=><section key={entry.id}><h4>{entry.title}</h4><RichText blocks={entry.body}/></section>)}</section>}
   </div>
  </section>
  <nav className="editorial-chapters" aria-label="Chapter navigation"><button onClick={()=>onNavigate(previous)}>← Previous chapter</button><button className="archive-home" onClick={()=>onNavigate('home')}>Return to Home ↗</button><button onClick={()=>onNavigate(next)}>Next chapter →</button></nav>
  <footer className="editorial-footer"><span>MEMOIR / PERSONAL ARCHIVE</span><span>Personal photos and final stories will be added after review.</span></footer>
 </div>;
}
