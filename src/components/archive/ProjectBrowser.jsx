import React,{useRef,useState,useId} from 'react';
import {safeUrl} from '../../utils/safe-url.js';
import {Reflection} from './RichText.jsx';

export const projectImages=project=>(project.images||[]).filter(image=>safeUrl(image.src,{image:true}));

// A native dialog keeps the gallery mounted and traps focus without changing routes.
export default function ProjectBrowser({projects=[],variant='project'}){
 const titleId=useId(),memory=variant==='memory';
 const [selected,setSelected]=useState(null),[tab,setTab]=useState('pictures'),[picture,setPicture]=useState(0);
 const dialog=useRef(null),origin=useRef(null),scroll=useRef(null),root=useRef(null);
 const open=(project,event,index=0)=>{
  origin.current=event.currentTarget;
  const page=root.current.closest('.journey-page');
  scroll.current={page,top:page?.scrollTop,left:page?.scrollLeft};
  setSelected(project);setTab('pictures');setPicture(index);dialog.current.showModal();
 };
 const closed=()=>{
  setSelected(null);origin.current?.focus({preventScroll:true});
  const saved=scroll.current;if(saved?.page)saved.page.scrollTo({top:saved.top,left:saved.left,behavior:'instant'});
 };
 const images=selected?projectImages(selected):[];
 const records=projects;
 return <div className={memory?'project-browser memory-browser':'project-browser'} ref={root}>
  {projects.length>0&&<div className="editorial-gallery">{records.map((project,i)=>memory?<article className="editorial-memory" key={project.id||i}><div className="memory-pictures">{projectImages(project).map((image,j)=><button className="memory-picture" key={image.src+j} onClick={event=>open(project,event,j)} aria-label={`View ${project.title}, memory picture ${j+1}`}><img src={image.src} alt={image.alt||`${project.title}, picture ${j+1}`} loading="lazy"/></button>)}</div><div className="memory-caption"><h4>{project.title}</h4>{project.description&&<p>{project.description}</p>}</div></article>:<article className="editorial-project" key={project.id||i}>
   <button className="project-open" onClick={event=>open(project,event)} aria-label={`View ${project.title}`}>
    {projectImages(project)[0]?<img src={projectImages(project)[0].src} alt={projectImages(project)[0].alt||project.title} loading="lazy"/>:<span className="project-media-empty" aria-hidden="true"/>}
    {projects.length>0&&<span className="project-caption"><strong>{project.title}</strong><span>{project.description||'Project details have not been added yet.'}</span><span className="project-open-label">View pictures & details ↗</span></span>}
   </button>
  </article>)}</div>}
  <dialog className="project-dialog" ref={dialog} aria-labelledby={titleId} onClose={closed} onCancel={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape')event.stopPropagation();}} onClick={event=>{if(event.target===event.currentTarget)dialog.current.close();}}>
   <header><h2 id={titleId}>{selected?.title}</h2><button className="project-close" onClick={()=>dialog.current.close()}>Close and return</button></header>
   {!memory&&<nav className="project-detail-tabs" aria-label="Project views">{['pictures','details','reflection'].map(item=><button key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{item[0].toUpperCase()+item.slice(1)}</button>)}</nav>}
   <div className="project-detail-content" role="region" aria-label={tab}>
    {tab==='pictures'&&(images.length?<><figure><img src={images[picture].src} alt={images[picture].alt||`${selected.title}, picture ${picture+1}`}/>{images[picture].caption&&<figcaption>{images[picture].caption}</figcaption>}</figure>{images.length>1&&<nav className="project-picture-navigation" aria-label="Project pictures"><button disabled={picture===0} onClick={()=>setPicture(i=>i-1)}>← Previous picture</button><span aria-live="polite">{picture+1} / {images.length}</span><button disabled={picture===images.length-1} onClick={()=>setPicture(i=>i+1)}>Next picture →</button></nav>}</>:<p className="project-content-placeholder">Project pictures have not been added yet.</p>)}
    {memory&&selected?.description&&<p className="memory-description">{selected.description}</p>}
    {tab==='details'&&<><p>{selected?.description||''}</p><dl>{selected?.date&&<><dt>Date</dt><dd>{selected.date}</dd></>}{selected?.subject&&<><dt>Subject</dt><dd>{selected.subject}</dd></>}</dl>{selected?.technologies?.length>0&&<ul className="project-technologies">{selected.technologies.map(tech=><li key={tech}>{tech}</li>)}</ul>}{safeUrl(selected?.url)&&<a href={safeUrl(selected.url)} target="_blank" rel="noopener noreferrer">Visit project ↗</a>}</>}
    {tab==='reflection'&&<Reflection blocks={selected?.reflection||selected?.reflections||[]}/>}
    {tab==='details'&&selected?.attachments?.length>0&&<ul>{selected.attachments.map((file,i)=>safeUrl(file.url)&&<li key={file.url}><a href={safeUrl(file.url)} download>{file.name||`Attachment ${i+1}`}</a></li>)}</ul>}
   </div>
  </dialog>
 </div>;
}
