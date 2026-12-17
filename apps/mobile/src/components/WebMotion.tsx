import {nativeTap} from '../services/sound';
import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';

export function useDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 960;
}

// React Native Web forwards dataSet as HTML data attributes.
export function motion(kind: string): {} {
  return Platform.OS === 'web' ? { dataSet: { motion: kind } } : {};
}

const css = `
[data-motion]:focus-visible { outline: 3px solid #1683da; outline-offset: 2px; }
@media (prefers-reduced-motion:no-preference) {
  @keyframes ilcReveal { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
  [data-motion=photo], [data-motion=cta] { animation: ilcReveal .36s cubic-bezier(.23,1,.32,1); }
}
@media (hover:hover) and (pointer:fine) {
  [data-motion=control]:hover { background-color: #00785f14; }
  [data-motion=pill]:hover { background-color: #005944; }
  [data-motion=arrow]:hover { background-color: #ffffff30; }
  [data-motion=tile]:hover { box-shadow: 0 9px 24px #12493919; }
  [data-motion=video]:hover [data-motion=title] { color: #00785f; }
  [data-motion=banner]:hover [data-motion=cta] { background-color: #e7fff5; }
  @media (prefers-reduced-motion:no-preference) {
    [data-motion] { transition: transform .32s cubic-bezier(.23,1,.32,1), color .2s, background-color .2s, box-shadow .3s; }
    [data-motion=video]:hover [data-motion=photo] { transform: scale(1.055); }
    [data-motion=tile]:hover { transform: translateY(-3px); }
    [data-motion=tile]:hover [data-motion=icon] { transform: scale(1.09); }
    [data-motion=banner]:hover [data-motion=cta] { transform: translateX(4px); }
    [data-motion=tile]:active, [data-motion=pill]:active, [data-motion=control]:active { transform: scale(.97); }
  }
}
`;

export function WebMotion() {
  return Platform.OS === 'web' ? React.createElement('style', null, css) : null;
}
