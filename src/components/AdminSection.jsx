import React from 'react';import Icon from './Icon.jsx';
export default function AdminSection({title,children,className='',defaultOpen=false,summaryStyle,icon}){
 return <details className={'admin-card admin-section '+className} open={defaultOpen}><summary style={summaryStyle}><h3>{icon&&<Icon name={icon} size={20}/>}<span>{title}</span></h3><Icon name="chevron" size={18}/></summary><div className="admin-section-content">{children}</div></details>;
}
