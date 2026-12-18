/**
 * Calendario .ics (RFC 5545) con los plazos del atleta. Es puro para poder probarlo:
 * - escapa «\», «;», «,» y los saltos de línea de los textos;
 * - pliega las líneas de más de 75 octetos (UTF-8) sin partir un carácter: salto CRLF y la línea sigue tras un espacio;
 * - cada línea termina en CRLF, también la última.
 */
export interface IcsDeadline { id: string; title: string; deadline: string; organization: string | null }

export const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

const encoder = new TextEncoder();

/** Pliega una línea a 75 octetos como máximo. El espacio inicial de cada continuación cuenta dentro de esos 75. */
export function icsFold(line: string): string {
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (bytes + n > 75) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

const day = (d: string) => d.slice(0, 10).replace(/-/g, '');
const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function deadlinesCalendar(items: readonly IcsDeadline[], siteUrl: string, now: Date = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Gala Alliance//Plazos//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:The Gala Alliance · Plazos'];
  // Solo plazos con fecha de día (una columna date también admite «infinity», que no es una fecha de calendario).
  for (const o of items.filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x.deadline))) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${o.id}@thegalaalliance`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${day(o.deadline)}`,
      `SUMMARY:${icsEscape(o.organization ? `Plazo: ${o.title} (${o.organization})` : `Plazo: ${o.title}`)}`,
      `URL:${siteUrl}/app/opportunities/${o.id}`,
      'BEGIN:VALARM',
      'TRIGGER:-P7D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape('Queda una semana para el plazo')}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(icsFold).join('\r\n') + '\r\n';
}
