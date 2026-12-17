import {translate} from '../lib/i18n.js';
import {chartDirectoryPath} from '../lib/seo.js';

export default function ChartDirectoryLink({locale,className}){
 return <a className={className} href={chartDirectoryPath} hrefLang="en">{translate('Browse the chart library',locale)}</a>;
}
