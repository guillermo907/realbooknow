# Interface languages

Jazzbook supports English (`en`), Spanish (`es`), French (`fr`), and German (`de`). New personal preferences
use automatic mode: the first supported entry in the browser's language list
is selected. If there is no supported match, the site default applies; a new
installation's fallback is English. Existing explicit choices are preserved.

- **Administration → Site content → Language:** select the site's default
  fallback language, then publish settings. Existing admin authentication and
  publication permissions apply. The **Language icons** selector offers **Always show flags**, **Dynamic**,
  and **Always show globe**. Always mode uses USA / Mexico / France / Germany
  for English / Spanish / French / German. Dynamic mode shows a regional flag
  only for the first supported browser language; other entries use the globe.
- **Navbar globe / language code:** open the language list and switch
  the interface immediately. The preference is kept
  in the existing device settings for signed-in users and guests.
- **Your room → Language preference:** choose **Automatic (browser language)**
  to resume detection, or **Follow site default** to use the admin choice.

The borderless selector shows a country flag only when the browser supplies an
explicit country region for the displayed language, such as `es-MX`, with a
local flag illustration available. Flags use flat circular SVG artwork, not
platform emoji or waving flags. Otherwise
it shows a globe. This is a regional preference, not a physical location claim.
It never invokes geolocation, asks permission, queries an IP-location service,
or sends the regional hint to a third party. Bare `es`, macro-regions such as
`es-419`, and unmatched languages do not invent a country.

The picker is generated from `LANGUAGE_OPTIONS`; Mandarin and Japanese can be
added once their complete interface catalogs are ready. Languages
without a catalog are not offered as if they were translated.

The site-content editor also has optional Spanish, French, and German versions of the practice
tagline, announcement, and help introduction. Visitors using those languages see the corresponding copy when
provided, with the original content as a fallback. The site name is unchanged.

Song titles, composer and account names, playlists, custom themes, chart text,
chord symbols, and exported musical data remain as authored. Translated dropdown
labels retain the original values used by the accompaniment engine and editor.
Search recognizes translated style names as well as their original names.

`src/lib/locales/{es,fr,de}.json` contain the interface messages and
`src/lib/locales/control-help-{es,fr,de}.json` contain the musical-control help.
`useI18n()` supplies the current language and interpolation function to React
components. No translation service, DOM text replacement, or additional runtime
dependency is used. Language changes do not restart audio playback.

Validation includes default and override precedence, persistent preferences,
PHP validation, translated content fields, flag visibility, React context and navbar rendering,
canonical dropdown values, message coverage, and the existing application tests.

The navbar menu keeps a pending option click alive when Safari blurs its trigger
with a null `relatedTarget`. An explicit focus exit still closes it. Document
pointer and click capture close the menu for outside interactions, with listener
cleanup on unmount; internal taps keep their native click/scroll behavior.
Regression tests cover null blur followed by selection, trigger focus restoration,
keyboard navigation, outside dismissal and cleanup. The exported app was checked
at 768×1024 for Spanish/French changes and the matching language URL/document
language. A physical iPad/Safari was not available for verification.
