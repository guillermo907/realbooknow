import {basePath,siteOrigin} from './seo.js';

// Public launch pricing for the Paddle domain review (Dec 17, 2026).
// These prices MUST match the Paddle catalogue exactly before checkout opens.
// Checkout opens via Paddle.js only when the server reports a complete
// Paddle configuration (see src/lib/paddle.js); until then the pricing
// page shows disabled "coming soon" buttons instead of inventing IDs.
export const pricingPlans=[
 {id:'free',name:'Free',monthly:0,yearly:0,insights:{en:'1 Harmony Insight per day',es:'1 Harmony Insight al día'}},
 {id:'pro',name:'Pro',monthly:6.99,yearly:49,insights:{en:'10 Harmony Insights per day',es:'10 Harmony Insights al día'}},
 {id:'unlimited',name:'Unlimited',monthly:9.99,yearly:79,insights:{en:'Unlimited Harmony Insights',es:'Harmony Insights ilimitados'}},
 {id:'lifetime_core',name:'Lifetime Core',oneTime:149,insights:{en:'10 Harmony Insights per day',es:'10 Harmony Insights al día'}},
];
export const pricingPath=(locale='en')=>basePath+'/'+(locale==='en'?'':locale+'/')+'pricing/';
export const pricingCopy={
 en:{
  title:'JazzCoda pricing',tag:'PLANS',back:'Back to JazzCoda',nav:'Pricing',
  lead:'Chord charts, a backing trio and Harmony Insights in your browser. Start free; upgrade when you want more Insights every day.',
  included:'Included in every plan: the full chart library, backing tracks in any key and tempo, and library sync with Google sign-in.',
  month:'month',year:'year',bestValue:'Best value — yearly',
  once:'one-time payment',lifetime:'Yours forever, as it is today. Includes core features and features available when you buy. Future new features require a Pro or Unlimited subscription.',
  freeDescription:'Play charts with the band at your own tempo.',
  currentFeatures:'Always current — every new feature as it ships.',buyLifetime:'Buy Lifetime Core',signInLifetime:'Sign in to buy Lifetime Core',alreadyIncluded:'Included with your account',
  save:{pro:'Save 42% vs monthly',unlimited:'Save 34% vs monthly'},
  freeCta:'Open JazzCoda',comingSoon:'Checkout coming soon',subscribeYearly:'Subscribe yearly',subscribeMonthly:'Subscribe monthly',signIn:'Sign in to subscribe',testMode:'Test checkout — no real payments.',
  taxNote:'Prices are in USD. Taxes may apply depending on your country and are calculated at checkout.',
  morNote:'Payments are processed by Paddle, our merchant of record and reseller. Paddle handles checkout, invoicing, sales tax/VAT, refunds and subscription billing; JazzCoda never sees or stores your full card number.',
  renewNote:'Pro and Unlimited renew automatically at the selected interval until cancelled. You can cancel at any time and keep access until the end of the paid period. Lifetime Core is a one-time purchase.',
  legal:'Terms of Service',refunds:'Refund Policy',privacy:'Privacy Policy',contact:'Questions? Contact us at',
 },
 es:{
  title:'Precios de JazzCoda',tag:'PLANES',back:'Volver a JazzCoda',nav:'Precios',
  lead:'Partituras de acordes, un trío de acompañamiento y Harmony Insights en tu navegador. Empieza gratis; mejora cuando quieras más Insights cada día.',
  included:'Incluido en todos los planes: la biblioteca completa de partituras, acompañamiento en cualquier tono y tempo, y sincronización con tu cuenta de Google.',
  month:'mes',year:'año',bestValue:'Mejor valor — anual',
  once:'pago único',lifetime:'Tuyo para siempre, tal como es hoy. Incluye las funciones esenciales y las disponibles al comprar. Las funciones nuevas requieren una suscripción Pro o Unlimited.',
  freeDescription:'Toca las partituras con la banda a tu propio tempo.',
  currentFeatures:'Siempre al día — todas las funciones nuevas en cuanto se publiquen.',buyLifetime:'Comprar Lifetime Core',signInLifetime:'Inicia sesión para comprar Lifetime Core',alreadyIncluded:'Incluido en tu cuenta',
  save:{pro:'Ahorra 42% vs mensual',unlimited:'Ahorra 34% vs mensual'},
  freeCta:'Abrir JazzCoda',comingSoon:'Pago próximamente',subscribeYearly:'Suscribirme anual',subscribeMonthly:'Suscribirme mensual',signIn:'Inicia sesión para suscribirte',testMode:'Pago de prueba — sin cobros reales.',
  taxNote:'Precios en USD. Pueden aplicar impuestos según tu país; se calculan al pagar.',
  morNote:'Los pagos los procesa Paddle, nuestro comerciante registrado (merchant of record) y revendedor. Paddle gestiona el pago, la facturación, impuestos/IVA, reembolsos y la facturación recurrente; JazzCoda nunca ve ni guarda tu número de tarjeta completo.',
  renewNote:'Pro y Unlimited se renuevan automáticamente en el intervalo elegido hasta que canceles. Puedes cancelar cuando quieras y conservas el acceso hasta el fin del periodo pagado. Lifetime Core es un pago único.',
  legal:'Términos del servicio',refunds:'Política de reembolso',privacy:'Aviso de privacidad',contact:'¿Preguntas? Escríbenos a',
 },
};
export function pricingMetadata(locale='en'){
 const c=pricingCopy[locale]||pricingCopy.en;
 const languages={en:siteOrigin+pricingPath('en'),es:siteOrigin+pricingPath('es'),'x-default':siteOrigin+pricingPath('en')};
 return {title:c.title+' · JazzCoda',description:c.lead,alternates:{canonical:siteOrigin+pricingPath(locale),languages},openGraph:{title:c.title+' · JazzCoda',description:c.lead,url:siteOrigin+pricingPath(locale)},twitter:{card:'summary',title:c.title+' · JazzCoda',description:c.lead}};
}
