import React,{useId} from 'react';

export function Cube({x=0,y=0,size=1,opacity=1}){
 return <g transform={`translate(${x} ${y}) scale(${size})`} opacity={opacity}>
  <path d="M0 17 32 0 64 17 32 35Z" fill="var(--cube-top,#a7baff)"/>
  <path d="M0 17 32 35V71L0 53Z" fill="var(--cube-left,#547bf0)"/>
  <path d="M32 35 64 17V53L32 71Z" fill="var(--cube-right,#2d4ccc)"/>
  <path d="M0 17 32 0 64 17V53L32 71 0 53ZM0 17 32 35 64 17M32 35v36" fill="none" stroke="#fff" strokeOpacity=".62" strokeWidth="1.4"/>
  <path d="m9 38 7 4v7l-7-4z" fill="white" opacity=".67"/>
 </g>;
}

export function Scene({kind='blocks'}){
 const id=useId();
 return <svg className={'art scene scene-'+kind} viewBox="0 0 320 150" aria-hidden="true">
   <defs>
    <radialGradient id={id}><stop stopColor="currentColor" stopOpacity=".34"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
    <linearGradient id={id+'paper'} x2=".9" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#e4e7ff"/></linearGradient>
   </defs>
   <ellipse cx="163" cy="123" rx="145" ry="24" fill={`url(#${id})`}/>
   {kind==='route'?<g fill="none">
    <path d="M50 107c37-54 64 15 109-15s37-64 91-52" stroke="#ddfff6" strokeWidth="2.5" strokeDasharray="6 6"/>
    {[[53,80,'#16e285'],[246,28,'#c8fa77']].map(([x,y,color])=><g key={x} transform={`translate(${x} ${y})`}><path d="M0 19S-15 4-15-7a15 15 0 0 1 30 0C15 4 0 19 0 19Z" fill={color} stroke="#eefff7" strokeWidth="2"/><circle cy="-7" r="5" fill="#08735c"/></g>)}
   </g>:<>
    <path d="m32 105 103-53 142 47-108 46zM73 110l103-56m-54 74 103-56m-138 6 136 45" fill="none" stroke="currentColor" strokeOpacity=".37" strokeWidth="1.2"/>
    {kind==='audit'?<>
     <Cube x={54} y={100} size={.56}/><path d="m89 110 25-12V72L89 84z" fill="#7759ee"/><path d="m119 117 27-13V56l-27 13z" fill="#627af6"/><path d="m150 115 29-13V40l-29 13z" fill="#5e5ce6"/><path d="m182 113 31-15V25l-31 15z" fill="#433cce"/><path d="m244 99 36 29" stroke="#4239c7" strokeWidth="13" strokeLinecap="round"/><circle cx="219" cy="77" r="32" fill="#dbcaff" fillOpacity=".46" stroke="#8677f8" strokeWidth="7"/><Cube x={202} y={56} size={.53}/>
    </>:kind==='cast'?<>
     <Cube x={58} y={91} size={.45}/><Cube x={238} y={74} size={.53}/><Cube x={250} y={30} size={.44}/><ellipse cx="159" cy="113" rx="58" ry="20" fill="#6385f2" stroke="#ebeeff" strokeWidth="3"/>
     <g transform="translate(134 24) rotate(16)"><rect width="76" height="60" rx="8" fill={`url(#${id}paper)`}/><path d="m23 27 11 11 22-21" stroke="#7953eb" strokeWidth="7" fill="none"/></g>
    </>:kind==='receipt'||kind==='vote'?<>
     <Cube x={61} y={94} size={.48}/><Cube x={237} y={85} size={.51}/><Cube x={111} y={44} size={1.55}/>
     <path d="m149 71 39-19" stroke="#3e43bf" strokeWidth="5" strokeLinecap="round"/>
     <g transform="translate(153 17) rotate(13)"><rect width="42" height="49" rx="3" fill={`url(#${id}paper)`}/><path d="m10 21 8 8 14-15" fill="none" stroke="#7860f5" strokeWidth="4"/></g><path d="m134 111 7 10 14-8" fill="none" stroke="#fff" strokeWidth="4"/>
    </>:kind==='supply'||kind==='shield'||kind==='trust'?<>
      <path d="m74 104 87 23 88-27m-88-45v72" fill="none" stroke="currentColor" strokeWidth="2.5"/>
      <Cube x={49} y={79} size={.8}/><Cube x={221} y={76} size={.8}/>
      {kind==='shield'?<g><path d="m161 24 36 12v27c0 24-17 41-36 50-19-9-36-26-36-50V36z" fill="#11a878" stroke="#a1fff0" strokeWidth="4"/><path d="m144 65 12 12 24-25" fill="none" stroke="#ebfffb" strokeWidth="6"/></g>:<Cube x={126} y={26} size={1.1}/>}
    </>:<>
     <Cube x={58} y={90} size={.5}/><Cube x={226} y={76} size={.55}/><Cube x={106} y={43} size={1.48}/>
     {kind==='certificate'&&<g transform="translate(143 14) rotate(-13)"><rect width="52" height="71" rx="4" fill={`url(#${id}paper)`}/><path d="M10 18h32m-32 9h30m-30 9h22" stroke="#7890dd" strokeWidth="2"/><circle cx="36" cy="53" r="8" fill="#526bea"/></g>}
    </>}
   </>}
 </svg>;
}