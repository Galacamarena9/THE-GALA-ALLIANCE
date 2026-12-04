'use client';

import { useEffect } from 'react';

/**
 * QA total: si falla el propio layout raíz, Next mostraba su pantalla genérica en inglés.
 * Aquí hay un mensaje en castellano, reintentar y salida a la portada. Estilos en línea: el CSS global puede no haber cargado.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b3d2e', color: '#f6f3ec', fontFamily: 'system-ui, sans-serif', padding: 24 }}>
        <main style={{ maxWidth: 440, textAlign: 'center' }}>
          <h1 style={{ fontSize: 32, margin: 0 }}>Algo no ha ido bien</h1>
          <p style={{ marginTop: 12, lineHeight: 1.5 }}>No es culpa tuya. Vuelve a intentarlo en unos segundos; si se repite, escríbenos y lo arreglamos.</p>
          <p style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => retry()} style={{ minHeight: 44, padding: '0 20px', borderRadius: 12, border: 0, background: '#d7ff3a', color: '#0b3d2e', fontWeight: 700, cursor: 'pointer' }}>Reintentar</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- el router puede no estar disponible aquí */}
            <a href="/" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 20px', borderRadius: 12, border: '1px solid #f6f3ec66', color: '#f6f3ec', fontWeight: 700, textDecoration: 'none' }}>Ir al inicio</a>
          </p>
          {error.digest && <p style={{ marginTop: 24, fontSize: 12, opacity: 0.7 }}>Código para soporte: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
