import ChartImportGuide from '../../../components/ChartImportGuide.jsx';
import {chartImportMetadata} from '../../../lib/chart-import-guide.js';

export async function generateMetadata({params}) {
 return chartImportMetadata((await params).locale);
}

export default async function Page({params}) {
 return <ChartImportGuide locale={(await params).locale}/>;
}
