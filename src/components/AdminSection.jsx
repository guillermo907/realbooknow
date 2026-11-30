import {useI18n} from '../store/LanguageProvider.jsx';
import React from 'react';import Icon from './Icon.jsx';
export default function AdminSection({title,children,className='',defaultOpen=false,summaryStyle}){const {tr}=useI18n();
 return <details className={'admin-card admin-section '+className} open={defaultOpen}><summary style={summaryStyle}><h3>{title}</h3><Icon name="chevron" size={18}/></summary><div className="admin-section-content">{children}</div></details>;
}
