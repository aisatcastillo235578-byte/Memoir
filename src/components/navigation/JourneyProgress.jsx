import React from 'react';

export default function JourneyProgress({displayedChapter,progressStep,progressPercent,total,fullView,fallback}){
 return <aside className="journey-progress" aria-label="Journey progress" inert={fullView&&!fallback}>
   <div className="journey-progress-meta"><strong>{displayedChapter.label}</strong><span>{progressStep}/{total}</span></div>
   <div className="journey-progress-track" role="progressbar" aria-label="Journey progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressPercent)} aria-valuetext={`${displayedChapter.label}, ${progressStep} of ${total} steps`}><span style={{width:`${progressPercent}%`}}/></div>
  </aside>;
}
