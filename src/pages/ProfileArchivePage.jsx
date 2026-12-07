import React from 'react';
import {profile} from '../data/profile.js';
import {contactLink} from '../components/archive/ProfileSections.jsx';
import ContactForm from '../components/archive/ContactForm.jsx';
import RichText from '../components/archive/RichText.jsx';
import '@fontsource/manrope/700.css';
import '@fontsource/inria-serif/400.css';
import '../styles/year-four.css';
import '../styles/memoir-design.css';

function ArchiveEnd({contact,onNavigate}){
 return <><nav className="editorial-chapters" aria-label="Chapter navigation"><button onClick={()=>onNavigate(contact?'about':'ojt')}>← Previous chapter</button><button className="archive-home" onClick={()=>onNavigate('home')}>Return to Home ↗</button>{contact?<span className="archive-end">End of archive</span>:<button onClick={()=>onNavigate('contact')}>Next chapter</button>}</nav><footer className="editorial-footer"><span>MEMOIR / PERSONAL ARCHIVE</span><span>A digital archive of my college journey.</span></footer></>;
}

export default function ProfileArchivePage({chapter,onNavigate}){
 const contact=chapter.id==='contact';
 const about=chapter.managedAbout;
 const channels=[['Email','Add your preferred email address','memoir-email'],['GitHub','Add your GitHub profile link','memoir-github'],['LinkedIn','Add your professional profile link','memoir-linkedin']];
 return <div className={`chapter-content editorial-page memoir-design-page memoir-profile-page ${contact?'memoir-contact':'memoir-about'}`} data-figma-node={contact?'30:772':'28:647'}>
  {!contact&&about?<>
   <header className="profile-hero about-hero" data-page-enter><div><h1 tabIndex={-1}>{about.title}</h1><p className="about-lead">{about.intro}</p></div>{about.images[0]&&<img className="about-illustration" src={about.images[0].src} alt={about.title}/>}</header>
   <div className="profile-identity" id="archive-profile">{[about.course,about.school,about.location].map((value,i)=><span key={i}>{value}</span>)}</div>
   <section className="editorial-section" id="archive-introduction"><RichText blocks={about.body}/>{about.skills.length>0&&<ul className="profile-skills">{about.skills.map((skill,i)=><li key={i}>{skill}</li>)}</ul>}</section>
  </>:contact?<>
   <header className="profile-hero contact-hero" data-page-enter><div><p className="profile-kicker">08 / CONTACT</p><h1 tabIndex={-1}>Contact</h1><h2>Let’s connect.</h2><p className="contact-lead">Have a question, an idea, or a project to share? I’d love to hear from you.</p></div><span className="contact-numeral" aria-hidden="true">08</span></header>
   <div className="profile-columns contact-columns" id="archive-contact">
    <section className="contact-channels"><p className="profile-label">01 / GET IN TOUCH</p><h2>Let’s stay in touch.</h2><p>Find me through these channels.</p><ul className="contact-links">{channels.map(([label,placeholder,icon])=>{
     const item=profile.contacts.find(item=>item.label===label),href=item&&contactLink(item);
     const content=<><span className="contact-icon"><img src={`/assets/images/${icon}.svg`} alt=""/></span><span className="contact-channel-copy"><strong>{label}</strong><span>{item?.name||item?.email||item?.url?.replace('https://','')||placeholder}</span></span>{href&&<span className="contact-channel-arrow" aria-hidden="true">↗</span>}</>;
     return <li key={label}>{href?<a href={href} {...(item.url?{target:'_blank',rel:'noopener noreferrer'}:{})}>{content}</a>:<div className="contact-channel-placeholder">{content}<span className="sr-only">Placeholder; no profile link supplied.</span></div>}</li>;
    })}</ul></section>
    <section className="contact-message"><p className="profile-label">02 / LEAVE A MESSAGE</p><h2>Write me a note.</h2><p>Questions, ideas, or just a hello — all are welcome.</p><ContactForm/></section>
   </div>
   <aside className="contact-signoff"><p className="profile-label">FROM THE MEMOIR ARCHIVE</p><blockquote>“Pag binato ka ng bato pls lambingin mo naman ako”</blockquote></aside>
  </>:<>
   <header className="profile-hero about-hero" data-page-enter><div><p className="profile-kicker">06 / THE PERSON BEHIND MEMOIR</p><h1 tabIndex={-1}>A little about me.</h1><p className="about-lead">An Comscie student, aspiring developer, and<br className="desktop-break"/> lifelong learner.</p></div><img className="about-illustration" src="/assets/images/memoir-about-illustration.svg" width="547" height="350" alt="An illustration of a student working at a laptop, labeled College Days / 06."/></header>
   <div className="profile-identity" id="archive-profile"><span>Computer Science</span><span>AISAT College–Dasmariñas</span><span>Philippines</span></div>
   <div className="profile-columns about-columns" id="archive-introduction"><section><p className="profile-label">01 / WHO I AM</p><h2>Curiosity turned into a craft.</h2><p>I’ve always been curious about how things work — from how applications are built to how design can make technology feel more human. In college, that curiosity grew into a passion for creating digital experiences that are useful, intuitive, and meaningful.</p></section><section><p className="profile-label">02 / WHAT I DO</p><ul className="profile-skills"><li><img src="/assets/images/memoir-code.svg" alt=""/>Web Development</li><li>Mahilig magpalambing</li><li>Video Editing</li><li>Graphic Design</li></ul></section></div>
   <section className="about-purpose"><p className="profile-label">03 / WHY MEMOIR</p><h2>More than the coursework.</h2><p>A digital archive of the experiences, challenges, projects,<br className="desktop-break"/> and people who shaped my college journey.</p></section>
   <blockquote className="about-quote">“ Still learning. Still creating. Still becoming. ”</blockquote>
  </>}
  <ArchiveEnd contact={contact} onNavigate={onNavigate}/>
 </div>;
}
