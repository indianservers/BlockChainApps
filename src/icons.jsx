import {appUrl} from './routes';
import React from 'react';

export function Icon({name, size = 20, className = ''}) {
  return <img className={`object-icon ${className}`} src={appUrl(`icons/${name}.png`)} width={size} height={size} alt="" aria-hidden="true" draggable="false"/>;
}

export function AppIcon({name, size = 36}) {
  return <Icon name={name} size={size} className="app-icon"/>;
}
