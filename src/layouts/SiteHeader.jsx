import React from 'react';
import MemoirMark from '../components/branding/MemoirMark.jsx';
import Icon from '../components/ui/Icon.jsx';
import {chapters} from '../data/chapters.js';

export default function SiteHeader({active,intro,fallback,editorial,fullView,menu,onHome,onSelect,theme,onThemeToggle,onMenuToggle,onReadingMode}){
 return <header className="topbar" inert={fullView&&!fallback&&!editorial}>
   <button className="brand" onClick={onHome} disabled={intro&&!fallback}><MemoirMark/><span className="journey-brand">MEMOIR</span></button>
   <nav id="main-navigation" className={`nav ${menu?'mobile-open':''}`} aria-label="Main navigation">{chapters.filter(c=>c.id!=='reflection').map(c=><button key={c.id} className={active.id===c.id?'selected':''} aria-current={active.id===c.id?'page':undefined} disabled={intro&&!fallback} onClick={()=>onSelect(c.id)}>{c.label}</button>)}<button className="mobile-reading-toggle" onClick={onReadingMode}>{fallback?'3D view':'Reading mode'}</button></nav>
   <div className="nav-tools"><button className="theme-toggle" onClick={onThemeToggle} aria-label={theme==='day'?'Switch to night mode':'Switch to day mode'}><Icon name={theme==='day'?'moon':'sun'}/>{theme==='day'?'Night':'Day'}</button><button className="menu-button" onClick={onMenuToggle} aria-expanded={menu} aria-controls="main-navigation">Menu</button><button className="outline-button reading-toggle" onClick={onReadingMode}>{fallback?'3D view':'Reading mode'}</button></div>
  </header>;
}
