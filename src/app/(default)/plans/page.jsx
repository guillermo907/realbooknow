import MembershipPage from '../../../components/MembershipPage.jsx';

import {membershipPath} from '../../../lib/membership.js';
import {siteOrigin} from '../../../lib/seo.js';

export const metadata = {
 title: 'JazzCoda Plans | Compare Memberships',
 description: 'Compare JazzCoda plans for jazz practice, including daily Harmony Insights, chart settings and practice controls.',
 alternates: {canonical: siteOrigin + membershipPath('plans')},
 robots: {index: true, follow: true},
};

export default function Page(){return <MembershipPage/>;}
