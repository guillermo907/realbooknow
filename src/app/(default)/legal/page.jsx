import LegalCenter from '../../../components/LegalCenter.jsx';
import {legalMetadata} from '../../../lib/legal.js';
export const metadata=legalMetadata('en');
export default function Page(){return <LegalCenter locale="en"/>;}
