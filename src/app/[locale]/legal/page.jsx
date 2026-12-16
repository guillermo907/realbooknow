import LegalCenter from '../../../components/LegalCenter.jsx';
import {legalMetadata} from '../../../lib/legal.js';
export async function generateMetadata({params}){return legalMetadata((await params).locale);}
export default async function Page({params}){return <LegalCenter locale={(await params).locale}/>;}
