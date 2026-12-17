import {publicPath,SEO_LANGUAGES,siteOrigin} from './seo.js';

export const chartImportPath = (locale = 'en') => publicPath(locale) + 'import-ireal-charts/';

export const chartImportCopy = {
 en: {
  title: 'Import iReal Pro charts into JazzCoda',
  summary: 'JazzCoda supports existing iReal Pro chord charts and playlists in irealb format. Paste a share link or upload an HTML export to open them in your browser.',
  link: 'Import iReal Pro charts',
  how: 'How to import a chart or playlist',
  steps: [
   'Copy the chart or playlist share link from iReal Pro, or save the shared HTML file. If you found it on a forum, copy the chart link itself.',
   'Open JazzCoda. In the Songs panel, choose “Import your charts”. Paste the link and select “Preview link”, or select “Choose files” and open the HTML file.',
   'Check the preview, then select “Import charts”. Your charts appear in My songs and can be played with JazzCoda accompaniment.'
  ],
  formats: 'Supported share formats',
  details: 'You can import individual charts and playlists from irealb:// links, older irealbook:// links, or HTML and text files containing those links.',
  storage: 'You can import as a guest. Guest charts stay on this device. Sign in if you want to sync your private library across devices.',
 },
 es: {
  title: 'Importa partituras de iReal Pro a JazzCoda',
  summary: 'JazzCoda admite las partituras de acordes y listas de iReal Pro en formato irealb. Pega un enlace compartido o sube un archivo HTML para abrirlas en tu navegador.',
  link: 'Importar partituras de iReal Pro',
  how: 'Cómo importar una partitura o una lista',
  steps: [
   'Copia el enlace para compartir desde iReal Pro o guarda el archivo HTML compartido.',
   'Abre JazzCoda y elige “Importar tus partituras” al pie del panel de canciones. Pega el enlace y abre la vista previa, o selecciona el archivo HTML.',
   'Revisa la vista previa y confirma la importación. Las partituras aparecen en Mis canciones y puedes tocarlas con el acompañamiento de JazzCoda.'
  ],
  formats: 'Formatos compatibles',
  details: 'Puedes importar partituras y listas desde enlaces irealb:// y enlaces antiguos irealbook://, o desde archivos HTML y de texto que los contengan.',
  storage: 'Puedes importar como invitado. Tus partituras se guardan en este dispositivo. Inicia sesión para sincronizar tu biblioteca privada entre dispositivos.',
 },
 fr: {
  title: 'Importer des grilles iReal Pro dans JazzCoda',
  summary: 'JazzCoda prend en charge vos grilles d’accords et playlists iReal Pro au format irealb. Collez un lien de partage ou importez un fichier HTML pour les ouvrir dans votre navigateur.',
  link: 'Importer des grilles iReal Pro',
  how: 'Comment importer une grille ou une playlist',
  steps: [
   'Copiez le lien de partage depuis iReal Pro ou enregistrez le fichier HTML partagé.',
   'Ouvrez JazzCoda et choisissez l’option d’importation en bas du panneau des morceaux. Collez le lien et affichez l’aperçu, ou sélectionnez le fichier HTML.',
   'Vérifiez l’aperçu et confirmez l’importation. Les grilles apparaissent dans vos morceaux et vous pouvez les travailler avec l’accompagnement JazzCoda.'
  ],
  formats: 'Formats de partage compatibles',
  details: 'Vous pouvez importer des grilles et des playlists à partir de liens irealb://, d’anciens liens irealbook:// ou de fichiers HTML et texte contenant ces liens.',
  storage: 'L’importation est possible en mode invité. Les grilles restent sur cet appareil. Connectez-vous pour synchroniser votre bibliothèque privée entre vos appareils.',
 },
 de: {
  title: 'iReal-Pro-Charts in JazzCoda importieren',
  summary: 'JazzCoda unterstützt vorhandene Akkordcharts und Playlists aus iReal Pro im irealb-Format. Füge einen Freigabelink ein oder lade eine HTML-Datei hoch, um sie im Browser zu öffnen.',
  link: 'iReal-Pro-Charts importieren',
  how: 'So importierst du Charts oder Playlists',
  steps: [
   'Kopiere den Freigabelink aus iReal Pro oder speichere die geteilte HTML-Datei.',
   'Öffne JazzCoda und wähle die Importfunktion unten in der Songliste. Füge den Link ein und öffne die Vorschau oder wähle die HTML-Datei aus.',
   'Prüfe die Vorschau und bestätige den Import. Die Charts erscheinen unter „Meine Songs“ und lassen sich mit JazzCoda-Begleitung üben.'
  ],
  formats: 'Unterstützte Freigabeformate',
  details: 'Einzelne Charts und Playlists lassen sich aus irealb://-Links, älteren irealbook://-Links sowie aus HTML- und Textdateien mit solchen Links importieren.',
  storage: 'Du kannst als Gast importieren. Deine Charts bleiben auf diesem Gerät. Melde dich an, um deine private Bibliothek zwischen Geräten zu synchronisieren.',
 },
 ja: {
  title: 'iReal Proのコード譜をJazzCodaに読み込む',
  summary: 'JazzCodaは、iReal Proのコード譜やプレイリストで使われるirealb形式に対応しています。共有リンクを貼り付けるか、HTMLファイルを選んでブラウザで開けます。',
  link: 'iReal Proのコード譜を読み込む',
  how: 'コード譜やプレイリストの読み込み方',
  steps: [
   'iReal Proから共有リンクをコピーするか、共有されたHTMLファイルを保存します。',
   'JazzCodaの曲一覧の下にあるインポート機能を開きます。共有リンクを貼り付けてプレビューを開くか、HTMLファイルを選択します。',
   '内容を確認してインポートします。読み込んだコード譜は自分の曲一覧に追加され、JazzCodaの伴奏で練習できます。'
  ],
  formats: '対応する共有形式',
  details: 'irealb://リンク、旧形式のirealbook://リンク、またはそれらのリンクを含むHTML・テキストファイルから曲やプレイリストを読み込めます。',
  storage: 'ゲストでもインポートできます。読み込んだ曲は使用中の端末に保存されます。ログインすると、個人のライブラリを複数の端末で同期できます。',
 },
};

export function chartImportAlternates() {
 return {
  ...Object.fromEntries(SEO_LANGUAGES.map(locale => [locale, siteOrigin + chartImportPath(locale)])),
  'x-default': siteOrigin + chartImportPath(),
 };
}

export function chartImportMetadata(locale) {
 const {title, summary} = chartImportCopy[locale];
 const url = siteOrigin + chartImportPath(locale);
 return {
  title: title + ' | iRealb',
  description: summary,
  alternates: {canonical: url, languages: chartImportAlternates()},
  openGraph: {type: 'article', siteName: 'JazzCoda', title, description: summary, url},
 };
}
