import PricingPage from '../../../components/PricingPage.jsx';
import {pricingMetadata} from '../../../lib/pricing.js';
export async function generateMetadata({params}){return pricingMetadata((await params).locale);}
export default async function Page({params}){return <PricingPage locale={(await params).locale}/>;}
