/**
 * Páginas «Para …» (QA web #6/#14): un mensaje y un CTA por audiencia. El cliente que paga es la agencia;
 * atletas, familias y clubes no pagan por estar. Todo lo que se afirma aquí existe en el producto: nada de cifras,
 * testimonios ni logos sin fuente. Los textos son la clave de traducción (tx) y tienen su inglés en `lib/i18n/en.ts`.
 */
import type { ActorRole } from '@/lib/domain/roles';

export type FooterAudience = 'agent' | 'athlete' | 'family' | 'club' | 'university' | 'coach' | 'brand';

export interface AudiencePage {
  slug: string;
  /** Tipo de cuenta con el que se da de alta (los clubes y academias usan la cuenta de coach o club). */
  role: ActorRole;
  /** Nombre en la navegación («Para …»). */
  nav: string;
  kicker: string;
  title: string;
  lead: string;
  problem: string;
  answer: string;
  services: string[];
  /** Qué cuesta, en una línea y sin letra pequeña. */
  price: string;
  primary: { label: string; href: string };
  secondary?: { label: string; href: string };
  /** Cómo funciona, en 3 pasos (título, texto). */
  steps: [string, string][];
  /** Preguntas propias de este público (pregunta, respuesta). */
  faq: [string, string][];
  footer: FooterAudience;
  metaTitle: string;
  metaDescription: string;
}

/** Orden: primero la agencia (cliente que paga) y después el resto de la alianza. */
export const AUDIENCES: AudiencePage[] = [
  {
    slug: 'agentes',
    role: 'agent',
    nav: 'Agencias',
    kicker: 'Para agentes y agencias',
    title: 'El sistema de trabajo de tu agencia, de Europa a la NCAA.',
    lead: 'Cada atleta, cada universidad y cada papel en un solo sitio, compartido con tu equipo y, si quieres, con el atleta y su familia.',
    problem: 'Llevas cada atleta y cada universidad entre hojas de cálculo, emails y WhatsApp, y los procesos se olvidan.',
    answer: 'Un tablero con cada proceso en 5 fases (introducción, evaluación, visita o prueba, oferta y decisión), quién lo lleva y qué toca hacer. Tu agencia, verificada; tus atletas, siempre con su consentimiento.',
    services: [
      'Cartera de atletas importable desde Excel (CSV), con su consentimiento',
      'Procesos por universidad en 5 fases, con próxima acción, tareas e historial',
      'Contactos de programas privados de tu agencia, importables desde Excel',
      'Bandeja con cada atleta (y su familia, si es menor) en el mismo hilo',
      'Roles de equipo y responsable por proceso',
      'Perfil de agencia verificada',
    ],
    price: 'Agente 79 €/mes y Agencia 199 €/mes, con 30 días gratis. Precio fundador −40 % de por vida para las 15 primeras agencias. Sin comisiones ni cobro por contactar.',
    primary: { label: 'Probar 30 días gratis', href: '/signup?role=agent&plan=agent_solo' },
    secondary: { label: 'Ver la demo sin registrarte', href: '/demo/agente' },
    steps: [
      ['Crea tu agencia', 'Alta en minutos y 30 días gratis. Verificamos tu agencia para que universidades y familias sepan con quién hablan.'],
      ['Importa tu cartera', 'Sube atletas y contactos de programas desde Excel (CSV). Cada atleta da su consentimiento y, si es menor, también su familia.'],
      ['Lleva cada proceso', 'Cada atleta con cada universidad en 5 fases, con tareas, responsable y la familia en el mismo hilo.'],
    ],
    faq: [
      ['¿Cobráis comisión por beca o por atleta?', 'No. Pagas una suscripción mensual y cancelas cuando quieras. Nunca cobramos por beca, por atleta ni por contactar.'],
      ['¿Puedo verlo antes de registrarme?', 'Sí. La demo enseña las pantallas reales de la app con datos de ejemplo, sin crear cuenta.'],
      ['¿Qué pasa con la elegibilidad NCAA de mis atletas?', 'Cada agencia confirma que sus tarifas no dependen de conseguir una beca ni de su importe, y el atleta solo la autoriza a compartir su perfil y acompañarle.'],
    ],
    footer: 'agent',
    metaTitle: 'Software para agencias de recruiting deportivo',
    metaDescription: 'Lleva cada atleta con cada universidad en 5 fases, con tu equipo y con su permiso. 30 días gratis, sin comisiones ni cobro por contactar.',
  },
  {
    slug: 'atletas',
    role: 'athlete',
    nav: 'Atletas',
    kicker: 'Para atletas',
    title: 'Si tienes nivel, que te puedan encontrar.',
    lead: 'Un solo Passport ante universidades, clubes y marcas verificados, juegues en la liga que juegues. Gratis para siempre.',
    problem: 'Hoy, si no vas con la selección, no juegas los mejores campeonatos o nadie mueve tu perfil, es fácil pasar desapercibido.',
    answer: 'Tu Passport te pone delante de organizaciones verificadas por tu nivel real, con datos comparables y el encaje con cada beca explicado.',
    services: ['Passport: tu perfil en el escaparate', 'Encaje explicado con cada beca', 'Roadmap y plazos según tu año', 'Candidaturas con seguimiento', 'Ofertas de marcas (18+)', 'Sports CV en PDF'],
    price: 'Gratis para siempre: la visibilidad nunca se paga.',
    primary: { label: 'Crear mi Passport gratis', href: '/signup?role=athlete' },
    secondary: { label: 'Hacer el test de opciones', href: '/test-opciones' },
    steps: [
      ['Crea tu Passport', 'Vídeo, estadísticas, notas e idiomas en un perfil. Gratis y en minutos.'],
      ['Pide que tu club lo confirme', 'Tus datos con el sello «confirmado por el club» valen más ante una universidad.'],
      ['Recibe y elige', 'Ves el encaje con cada beca explicado y decides a quién compartir tu perfil.'],
    ],
    faq: [
      ['¿Tengo que pagar algo?', 'No. El Passport, el escaparate, las candidaturas y recibir contacto son gratis para siempre.'],
      ['¿Quién puede ver mi perfil?', 'Solo organizaciones verificadas y las personas a las que tú das permiso. Si eres menor, tu familia está siempre en el circuito.'],
    ],
    footer: 'athlete',
    metaTitle: 'Para atletas: tu Passport gratis ante universidades verificadas',
    metaDescription: 'Crea tu Passport deportivo gratis y aparece ante universidades, clubes y marcas verificados, con el encaje de cada beca explicado.',
  },
  {
    slug: 'familias',
    role: 'parent',
    nav: 'Familias',
    kicker: 'Para familias',
    title: 'El proceso, los plazos y el coste real de cada opción, en un solo lugar.',
    lead: 'Acompañas a tu hijo o hija con la información a la vista y nada se comparte sin vuestro permiso.',
    problem: 'Un proceso en otro idioma, con plazos que no conoces y costes que nadie te explica con claridad.',
    answer: 'El proceso paso a paso, el coste neto real de cada opción y el control de la privacidad de tu hijo o hija. Si trabajáis con una agencia, la veis en el mismo proceso y decidís qué puede ver.',
    services: ['Panel del proceso de tu hijo o hija', 'Calculadora de coste neto y comparador', 'Plazos y documentos por etapa', 'Control de privacidad y permisos', 'Con menores, nada sin la firma del tutor'],
    price: 'Crear la cuenta es gratis. Los servicios Core y Elite son opcionales y de pago único.',
    primary: { label: 'Crear cuenta de familia', href: '/signup?role=parent' },
    secondary: { label: 'Calcular el coste real', href: '/calculadora' },
    steps: [
      ['Crea la cuenta de familia', 'Gratis. Te vinculas al perfil de tu hijo o hija y ves su proceso.'],
      ['Entiende cada opción', 'Plazos, documentos y el coste neto real de cada universidad, con datos oficiales.'],
      ['Decidid con calma', 'Nada se comparte sin vuestro permiso. Con menores, nada sin la firma del tutor.'],
    ],
    faq: [
      ['¿Hace falta pagar para usarlo?', 'No. La cuenta de familia es gratis. Core (247 €) y Elite (497 €) son servicios opcionales de pago único.'],
      ['¿Garantizáis una beca?', 'No, y desconfía de quien lo haga. Organizamos la información y el proceso; la decisión es de la universidad y de vuestra familia.'],
    ],
    footer: 'family',
    metaTitle: 'Para familias: el proceso y el coste real de una beca en EE. UU.',
    metaDescription: 'Plazos, documentos y coste neto real de cada opción para estudiar y competir en EE. UU., con control de la privacidad de tu hijo o hija.',
  },
  {
    slug: 'clubes',
    role: 'coach',
    nav: 'Clubes',
    kicker: 'Para clubes y academias',
    title: 'Tus jugadores, con datos confirmados por su club.',
    lead: 'Da visibilidad internacional a tu roster, confirma sus datos y organiza tus pruebas desde un mismo sitio.',
    problem: 'Tus jugadores con nivel dependen de vídeos sueltos y de datos que nadie puede comprobar.',
    answer: 'Confirmas las estadísticas de tus jugadores (sello «confirmado por el club»), publicas pruebas y sigues sus candidaturas, siempre con su consentimiento y el de su familia si son menores.',
    services: ['Roster por temporada con enlace de invitación y consentimiento de cada atleta', 'Validación de estadísticas por el club', 'Pruebas (trials) con inscripción y lista de convocados', 'Seguimiento de candidaturas y colocaciones de quien lo comparte'],
    price: 'Gratis durante el piloto.',
    primary: { label: 'Registrar mi club', href: '/signup?role=coach' },
    secondary: { label: 'Cómo protegemos a menores y datos', href: '/seguridad' },
    steps: [
      ['Registra tu club', 'Gratis durante el piloto. Te verificamos con el correo de vuestro dominio oficial.'],
      ['Invita a tu roster', 'Un enlace por temporada. Cada atleta acepta y, si es menor, también su familia.'],
      ['Confirma y publica', 'Valida estadísticas con el sello del club y publica pruebas con inscripción.'],
    ],
    faq: [
      ['¿Cuánto cuesta?', 'Nada durante el piloto.'],
      ['¿Qué ven de mis jugadores menores?', 'Sus perfiles son privados y solo los ven organizaciones verificadas con permiso de la familia.'],
    ],
    footer: 'club',
    metaTitle: 'Para clubes y academias: roster verificado y pruebas',
    metaDescription: 'Confirma los datos de tus jugadores, publica pruebas y sigue sus candidaturas a universidades y clubes verificados. Gratis durante el piloto.',
  },
  {
    slug: 'universidades',
    role: 'university',
    nav: 'Universidades',
    kicker: 'Para universidades',
    title: 'Publica becas, recibe candidatos compatibles y gestiona tus candidatos internacionales.',
    lead: 'Talento europeo con datos comparables, el origen de cada dato a la vista y una agencia verificada al otro lado cuando la hay.',
    problem: 'Encontrar talento internacional exige comparar perfiles en formatos distintos y comprobar cada dato a mano.',
    answer: 'Perfiles estructurados con el origen de cada dato, matching por beca y un pipeline propio. El contacto respeta la ventana de reclutamiento de la NCAA.',
    services: ['Perfil verificado en el directorio', 'Publicación de becas y plazas', 'Talento compatible por beca', 'Pipeline de recruiting con notas privadas', 'Equipo de coaches'],
    price: 'Gratis durante el piloto.',
    primary: { label: 'Registrar mi universidad', href: '/signup?role=university' },
    secondary: { label: 'Cómo protegemos a menores y datos', href: '/seguridad' },
    steps: [
      ['Registra tu programa', 'Gratis durante el piloto. Verificación con el correo del dominio oficial.'],
      ['Publica becas y plazas', 'Recibe candidatos compatibles con lo que buscas, con el origen de cada dato.'],
      ['Gestiona tu pipeline', 'Notas privadas, equipo de coaches y contacto que respeta la ventana NCAA.'],
    ],
    faq: [
      ['¿Cuánto cuesta?', 'Nada durante el piloto.'],
      ['¿Cómo sé que los datos son ciertos?', 'Cada dato muestra su origen: lo declara el atleta, lo confirma su club o viene de una fuente oficial.'],
    ],
    footer: 'university',
    metaTitle: 'Para universidades: talento europeo verificado para tu programa',
    metaDescription: 'Publica becas y recibe candidatos europeos con datos comparables y verificables, con un pipeline de recruiting propio. Gratis durante el piloto.',
  },
  {
    slug: 'coaches',
    role: 'coach',
    nav: 'Coaches',
    kicker: 'Para coaches y scouts',
    title: 'Encuentra talento europeo con datos comparables y el origen de cada dato.',
    lead: 'Busca por deporte, posición, año, nota y vídeo, y guarda tus listas con notas privadas.',
    problem: 'Horas viendo vídeos sueltos sin contexto académico ni económico.',
    answer: 'Búsqueda por deporte, posición, año, nota y vídeo, shortlists privadas y Gala IA para buscar en lenguaje natural.',
    services: ['Búsqueda avanzada por deporte, posición, año, nota…', 'Shortlists privadas con notas', 'Pipeline de tu universidad o club', 'Gala IA: búsqueda en lenguaje natural'],
    price: 'Gratis durante el piloto.',
    primary: { label: 'Crear cuenta de coach', href: '/signup?role=coach' },
    secondary: { label: 'Ver oportunidades', href: '/oportunidades' },
    steps: [
      ['Crea tu cuenta', 'Gratis durante el piloto.'],
      ['Busca con filtros', 'Deporte, posición, año, nota y vídeo, o en lenguaje natural con Gala IA.'],
      ['Guarda tus listas', 'Shortlists privadas con notas y seguimiento en tu pipeline.'],
    ],
    faq: [
      ['¿Cuánto cuesta?', 'Nada durante el piloto.'],
      ['¿Puedo contactar con menores?', 'Solo organizaciones verificadas, dentro de las normas NCAA y con la familia en el circuito.'],
    ],
    footer: 'coach',
    metaTitle: 'Para coaches y scouts: talento europeo comparable',
    metaDescription: 'Busca atletas europeos por deporte, posición, año, nota y vídeo, con shortlists privadas y el origen de cada dato. Gratis durante el piloto.',
  },
  {
    slug: 'marcas',
    role: 'brand',
    nav: 'Marcas',
    kicker: 'Para marcas',
    title: 'Publica ofertas y ficha atletas mayores de edad para promocionar tu marca.',
    lead: 'Colaboraciones transparentes, solo con atletas mayores de edad y con condiciones claras.',
    problem: 'Encontrar atletas auténticos con los que colaborar de forma transparente es caro y lento.',
    answer: 'Publica ofertas con condiciones claras y recibe candidaturas de atletas mayores de edad, con aviso NIL para los universitarios.',
    services: ['Ofertas de embajador, contenido, eventos…', 'Candidatos a cada oferta', 'Búsqueda de atletas 18+', 'Perfil de marca verificada'],
    price: 'Campañas de pago solo tras la revisión legal de contratos, fiscalidad e inmigración.',
    primary: { label: 'Crear cuenta de marca', href: '/signup?role=brand' },
    secondary: { label: 'Ver colaboraciones', href: '/oportunidades?v=brands' },
    steps: [
      ['Crea tu cuenta de marca', 'Te verificamos antes de publicar.'],
      ['Publica una oferta', 'Embajador, contenido o eventos, con condiciones claras.'],
      ['Elige candidatos', 'Solo atletas mayores de edad, con aviso NIL para los universitarios.'],
    ],
    faq: [
      ['¿Puedo colaborar con menores?', 'No. Las colaboraciones con marcas son solo para atletas mayores de edad.'],
      ['¿Cuándo se pueden pagar campañas?', 'Solo tras la revisión legal de contratos, fiscalidad e inmigración.'],
    ],
    footer: 'brand',
    metaTitle: 'Para marcas: colaboraciones con atletas mayores de edad',
    metaDescription: 'Publica ofertas de embajador, contenido o eventos y recibe candidaturas de atletas mayores de edad, con condiciones claras y aviso NIL.',
  },
];

export const audienceBySlug = (slug: string) => AUDIENCES.find((a) => a.slug === slug);
