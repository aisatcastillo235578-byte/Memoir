import React from 'react';
import Icon from '../ui/Icon.jsx';
import MemoirMark from '../branding/MemoirMark.jsx';

export default function ReaderToolbar({fallback,stage,busy,fullView,onBack,onToggleFullView}){
 return <div className="reader-toolbar"><button onClick={onBack} disabled={!fallback&&stage==='room'} className="reader-back"><Icon name="back"/> {fallback?'Home':'Room'}</button><span className="reader-brand"><MemoirMark/>MEMOIR</span><div className="reader-actions">{!fallback&&<button onClick={onToggleFullView} disabled={busy&&!fallback} aria-pressed={fullView}>{fullView?'Back to monitor':'Full view'}</button>}</div></div>;
}
