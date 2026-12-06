import { Html, Head, Main, NextScript, DocumentProps } from 'next/document'

export default function Document(props: DocumentProps) {
  // Mr. Nuts se instala como su propia app (ardilla, abre directo en /nuts)
  const nuts = (props.__NEXT_DATA__?.page || '').startsWith('/nuts')
  return (
    <Html lang="es">
      <Head>
        <link rel="manifest" href={nuts ? '/nuts-manifest.json' : '/manifest.json'} />
        <meta name="theme-color" content={nuts ? '#663D1F' : '#1a1a1a'} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content={nuts ? 'Mr. Nuts' : 'Mr. Chester'} />
        <link rel="apple-touch-icon" href={nuts ? '/nuts-icon-192.png' : '/icon-192.png'} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
