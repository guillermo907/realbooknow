import PricingPage from '../../../components/PricingPage.jsx';
import {pricingMetadata} from '../../../lib/pricing.js';
export const metadata=pricingMetadata('en');
export default function Page(){return <PricingPage locale="en"/>;}
