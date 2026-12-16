import SiteDocument,{documentMetadata,viewport} from '../../components/SiteDocument.jsx';
export const metadata=documentMetadata;
export {viewport};
export default function Layout({children}){return <SiteDocument>{children}</SiteDocument>;}
