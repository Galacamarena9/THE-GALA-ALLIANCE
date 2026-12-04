import { Badge, Card, CardTitle } from '@/components/ui';
import type { IntegrationStatus } from '@/lib/integrations';

/**
 * Operaciones Gala → «Estado de servicios» (solo admins con doble factor; la página ya lo exige).
 * Dice qué integraciones están configuradas y qué deja de funcionar si falta alguna. Nunca muestra valores:
 * solo el NOMBRE de la variable que hay que añadir en Cloudflare (Settings → Variables and Secrets).
 */
export function ServiceStatusCard({ items, db }: { items: IntegrationStatus[]; db?: 'ok' | 'down' | 'not_configured' }) {
  const missing = items.filter((i) => !i.configured && i.key !== 'captcha');
  return (
    <Card className="mb-5" data-testid="service-status">
      <CardTitle kicker="Conexiones" action={<Badge tone={missing.length ? 'warn' : 'ok'}>{missing.length ? `${missing.length} sin configurar` : 'Todo conectado'}</Badge>}>Estado de servicios</CardTitle>
      {db === 'down' && <p className="mb-3 text-sm text-danger" role="alert">La base de datos no responde ahora mismo.</p>}
      <ul className="divide-y divide-line" aria-label="Integraciones">
        {items.map((i) => (
          <li key={i.key} className="py-3 text-sm" data-testid={`service-${i.key}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-paper">{i.label}</p>
              <Badge tone={i.configured ? (i.note ? 'warn' : 'ok') : i.key === 'captcha' ? 'neutral' : 'danger'}>{i.configured ? 'Configurado' : i.key === 'captcha' ? 'Opcional' : 'Falta'}</Badge>
            </div>
            {!i.configured && <p className="mt-1 text-muted">{i.affects}</p>}
            {!i.configured && i.missing.length > 0 && <p className="mt-1 text-xs text-faint">Añade en Cloudflare: {i.missing.map((m) => <code key={m} className="mr-1 rounded bg-surface-2 px-1">{m}</code>)}</p>}
            {i.note && <p className="mt-1 text-xs text-warn">{i.note}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-faint">Solo se comprueba si cada clave existe, nunca su valor. Las variables que empiezan por NEXT_PUBLIC_ se leen al compilar: tras añadirlas hay que volver a desplegar.</p>
    </Card>
  );
}
