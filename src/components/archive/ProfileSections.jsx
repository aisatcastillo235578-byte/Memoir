import React from 'react';
import {profile} from '../../data/profile.js';
import {safeUrl} from '../../utils/safe-url.js';

export function contactLink(contact){
  if(contact.email&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(contact.email))return `mailto:${encodeURIComponent(contact.email)}`;
  return /^https:\/\//.test(contact.url||'')?safeUrl(contact.url):undefined;
}

export default function ProfileSections({contact=false}){
  const contacts=profile.contacts.filter(item=>contactLink(item));
  if(contact)return <section className="editorial-section profile-section" id="archive-contact" data-page-enter>
    <h2 className="editorial-heading">Contact information</h2>
    <p className="profile-intro">For questions about this college journey, use one of the links below.</p>
    {contacts.length?<ul className="contact-links">{contacts.map(item=><li key={item.label}><a href={contactLink(item)} {...(item.url?{target:'_blank',rel:'noopener noreferrer'}:{})}><span>{item.label}</span><strong>{item.email||item.url.replace('https://','')}</strong><span className="contact-action">{item.email?'Write an email':'Visit profile'} <span aria-hidden="true">↗</span>{item.url&&<span className="sr-only"> (opens in a new tab)</span>}</span></a></li>)}</ul>:<p className="contact-unavailable">Public contact details have not been added yet.</p>}
  </section>;
  return <>
    <section className="editorial-section profile-section" id="archive-profile" data-page-enter><h2 className="editorial-heading">Behind the <em>archive.</em></h2><p className="profile-intro">I’m an IT student at {profile.school}. MEMOIR is my personal, interactive archive of college life.</p><dl className="profile-facts"><div><dt>Course</dt><dd>{profile.course}</dd></div><div><dt>School</dt><dd>{profile.school}</dd></div></dl></section>
    <section className="editorial-section" id="archive-introduction"><h2 className="editorial-heading">A personal <em>introduction.</em></h2><p className="profile-intro">This part of the archive is still being written. Personal interests, skills, and experiences will be added after review.</p></section>
  </>;
}
