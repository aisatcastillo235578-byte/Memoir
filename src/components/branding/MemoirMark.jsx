import React from 'react';
import {memoirMarkPaths} from '../../assets/branding/memoir-mark.js';

export default function MemoirMark(){
  return <svg className="memoir-mark" viewBox="0 0 96 72" fill="currentColor" aria-hidden="true" focusable="false">{memoirMarkPaths.map((path,i)=><path key={i} d={path} fillRule="evenodd"/>)}</svg>;
}
