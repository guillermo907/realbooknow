import ChartImportGuide from '../../../components/ChartImportGuide.jsx';
import {chartImportMetadata} from '../../../lib/chart-import-guide.js';

export const metadata = chartImportMetadata('en');

export default function Page() {
 return <ChartImportGuide locale="en"/>;
}
