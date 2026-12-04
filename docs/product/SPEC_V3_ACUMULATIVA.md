**THE GALA ALLIANCE**

PRODUCT SPECIFICATION · AGENT & AGENCY OS + COACH & SCOUT EXPERIENCE

Especificación estratégica y funcional acumulativa

Versión 2.0 · 23 de noviembre de 2026

  -----------------------------------------------------------------------
  **DOCUMENTO DE PRODUCTO PARA CONTINUAR EL DESARROLLO CON CLAUDE\
  \
  Este documento define requisitos, decisiones, hipótesis y prioridades.
  No acredita que estas funciones estén implementadas, desplegadas o
  validadas comercialmente.**
  -----------------------------------------------------------------------

  -----------------------------------------------------------------------

# 0. Instrucciones para Claude

Utiliza este documento como especificación acumulativa de producto para
The Gala Alliance. No reduzcas el proyecto a una web corporativa ni a un
CRM genérico. Antes de modificar código, inspecciona el repositorio, la
arquitectura y el estado real de la aplicación.

-   Preserva las decisiones confirmadas y distingue siempre decisiones,
    hipótesis por validar y recomendaciones.

-   No inventes clientes, usuarios, ingresos, entrevistas, validaciones,
    integraciones ni capacidades implementadas.

-   No afirmes que has construido o desplegado algo si únicamente has
    producido documentación o código sin verificar.

-   No sustituyas ni reestructures el backend actual sin auditar primero
    su estado, datos, dependencias y riesgos.

-   Desarrolla progresivamente por módulos. Esta especificación
    acumulativa conserva Agent & Agency OS (módulo 02) y añade Coach &
    Scout Experience (módulo 03).

-   Prioriza flujos completos, permisos correctos y datos fiables antes
    que animaciones, gráficos decorativos o funcionalidades de IA
    superficiales.

-   Si falta información técnica, inspecciona y documenta lo que existe;
    no rellenes los huecos con suposiciones.

# 1. Visión y contexto del producto

The Gala Alliance debe convertirse en un ecosistema tecnológico global e
independiente de su fundadora que conecte atletas, agentes y agencias,
familias, coaches y scouts, universidades y marcas. La visión es
multideporte, con entrada inicial en recruiting internacional hacia
NCAA. La arquitectura debe admitir varios deportes, pero no desarrollar
todos con la misma profundidad desde el inicio.

La marca debe sentirse premium, profesional, tecnológica y cercana,
generando comunidad y confianza. La plataforma escalable debe mantenerse
separada de Gala Advisory, que ofrecerá servicios personalizados y
contratados de forma independiente.

## 1.1 Decisiones confirmadas

-   Visión global y multideporte, con primera profundidad funcional en
    recruiting internacional hacia NCAA.

-   Experiencias diferenciadas por tipo de usuario, apoyadas por
    infraestructura compartida.

-   Athlete Experience ya tiene una primera especificación: Athlete
    Passport, dashboard, discovery y oportunidades, gestión de carrera,
    comunidad, comunicación y Gala AI.

-   El acceso básico gratuito del atleta es una hipótesis inicial, no
    una decisión comercial validada.

-   Agent & Agency OS quedó especificado en la versión 1.0; Coach &
    Scout Experience se incorpora en esta versión 2.0.

-   No está decidido qué actor será el principal pagador. Deben
    compararse necesidades, valor económico, disposición a pagar y
    modelos B2B.

-   Gala Advisory y la plataforma deben permanecer separadas.

## 1.2 Principios de producto

-   Identidad y portabilidad del atleta: el perfil no pertenece a una
    agencia.

-   Privacidad por diseño: una relación con una agencia no concede
    acceso ilimitado.

-   Datos trazables: fuente, fecha y estado de verificación para
    información relevante.

-   Experiencias por rol: no todos los participantes necesitan las
    mismas pantallas ni permisos.

-   Multideporte mediante modelos extensibles, no mediante una falsa
    uniformidad de métricas.

-   IA asistiva y explicable: nunca inventa datos ni toma decisiones
    deportivas o académicas por las personas.

# 2. Objetivo de Agent & Agency OS

Agent & Agency OS es el entorno de trabajo de agentes, asesores y
agencias que gestionan deportistas y procesos de recruiting. No debe ser
simplemente un CRM deportivo. Debe permitir gestionar una cartera de
atletas, coordinar procesos de recruiting, mantener relaciones y
trabajar con información fiable, con permisos diferenciados y
trazabilidad.

  -----------------------------------------------------------------------
  **Problema operativo**              **Necesidad funcional**
  ----------------------------------- -----------------------------------
  Información repartida entre Excel,  Ficha centralizada y actualizada
  email, WhatsApp y documentos        por atleta.

  Falta de visibilidad de los         Proceso independiente por atleta,
  procesos universitarios             programa y ciclo.

  Seguimientos olvidados              Tareas, responsables, fechas y
                                      alertas.

  Búsquedas y análisis repetidos      Datos universitarios reutilizables
                                      y trazables.

  Dependencia de una persona del      Asignaciones, historial y
  equipo                              conocimiento compartido.

  Documentos compartidos sin control  Permisos granulares, versiones y
                                      auditoría.

  Dificultad para demostrar           Métricas operativas y resultados
  resultados                          por etapa.
  -----------------------------------------------------------------------

Preguntas que el sistema debe responder: qué atletas gestiona la
agencia, en qué situación están, qué universidades encajan, a quién se
ha contactado, quién ha respondido, qué falta, quién debe actuar, qué
procesos están estancados y qué resultados se están obteniendo.

# 3. Posicionamiento competitivo y diferenciación

No considerar diferenciadores suficientes las fichas de atleta, CRM,
pipeline, emails generados por IA o matching universitario: son
capacidades que ya aparecen en productos del mercado.

  -----------------------------------------------------------------------
  **Referencia            **Orientación           **Implicación**
  competitiva**           observada**             
  ----------------------- ----------------------- -----------------------
  ScoutPath               Software de recruiting  No competir solo con un
                          y gestión de agencias;  CRM de agencias.
                          presenta perfiles,      
                          matching, pipeline,     
                          documentación y         
                          permisos.               

  Varsity Zen             Gestión de atletas,     Las funciones básicas
                          embudos de recruiting,  de agencia ya tienen
                          comunicación y          oferta.
                          matching.               

  Verified Athletics      Recruiting y gestión de La experiencia
                          plantillas desde el     universitaria debe
                          lado de                 tener necesidades
                          programas/coaches.      propias.
  -----------------------------------------------------------------------

Hipótesis de diferenciación: The Gala Alliance puede convertirse en
infraestructura compartida entre agencia, atleta, familia, coach y
universidad, con identidad portable, colaboración controlada y datos
trazables. Esto no es una ventaja validada ni necesariamente única; debe
comprobarse con usuarios y comparación competitiva.

Fuentes de referencia para revisar y volver a verificar:
https://scoutpath.eu/agencies · https://scoutpath.eu/pricing ·
https://www.varsityzen.com/en/agencies ·
https://www.verifiedathletics.com/

# 4. Usuarios, organizaciones y permisos

  -----------------------------------------------------------------------
  **Rol interno**                     **Permisos / responsabilidad
                                      previstos**
  ----------------------------------- -----------------------------------
  Owner                               Configuración de organización,
                                      miembros, permisos y facturación.

  Admin                               Gestión operativa de cartera,
                                      procesos y miembros.

  Recruiting Manager                  Supervisión de equipos, atletas y
                                      procesos.

  Recruiter / Agent                   Gestión de atletas asignados,
                                      contactos y oportunidades.

  Scout / Analyst                     Evaluaciones deportivas e informes
                                      autorizados.

  Operations / Compliance             Documentación, tareas
                                      administrativas y controles.

  Viewer                              Solo lectura de información
                                      autorizada.
  -----------------------------------------------------------------------

Usuarios externos: atletas, padres/tutores, coaches personales, coaches
universitarios y colaboradores externos. No se convierten
automáticamente en miembros de una agencia.

La autorización debe considerar: organización, rol, relación autorizada
con el atleta y alcance concreto de la información. La agencia tiene un
espacio privado propio, pero el Athlete Passport es compartido y
controlado por el atleta según permisos.

Separar siempre: (1) perfil compartido del atleta y espacio privado de
agencia; (2) relación contractual/de representación y autorización
técnica de acceso; (3) universidad, programa deportivo y proceso de
recruiting. No revelar a otras agencias la existencia de relaciones
privadas del atleta.

Las notas internas pueden ocultarse en la interfaz a otros usuarios,
pero eso no las excluye automáticamente de obligaciones legales de
acceso a datos personales.

# 5. Flujos funcionales

## 5.1 Incorporación de atleta

1.  Crear registro provisional mínimo y registrar el origen del
    contacto.

2.  Invitar al atleta para reclamar o vincular su identidad existente.

3.  Definir la relación con la agencia, su alcance y permisos.

4.  Vincular el Athlete Passport existente; pedir únicamente los datos
    que falten.

5.  Asignar recruiter responsable, prioridad y objetivo.

6.  Limitar datos provisionales: no publicar, descubrir externamente ni
    subir documentos sensibles antes de tener base jurídica y permisos
    adecuados.

## 5.2 Evaluación del atleta

-   Nivel deportivo, posición/especialidad, resultados y estadísticas.

-   Vídeos, competiciones y trayectoria.

-   Formación académica, idiomas, objetivos y preferencias.

-   Disponibilidad temporal y checklist documental.

-   Procedencia por dato: declarado por atleta, confirmado por club,
    publicado por federación o verificado por tercero.

No presentar todas las fuentes como si tuvieran el mismo nivel de
fiabilidad.

## 5.3 Búsqueda de universidades

-   Filtros por deporte, división/categoría, país/región, programa y
    temporada.

-   Titulaciones, nivel académico, coste estimado, idioma y requisitos
    conocidos.

-   Compatibilidad deportiva y criterios específicos del deporte.

-   Mostrar motivos de compatibilidad, desconocidos, fuente y última
    actualización.

-   No presentar matching como probabilidad de admisión, beca o
    contratación.

## 5.4 Proceso de recruiting

Entidad central: atleta + programa universitario + temporada/ciclo. Un
atleta puede tener varios procesos simultáneos, incluso dentro de una
institución.

-   Estados iniciales configurables: Research; Fit Review; Shortlisted;
    Approved to Contact; Contacted; Response Received; Active
    Conversation; Evaluation / Visit; Academic & Eligibility Review;
    Offer / Aid Discussion; Decision Pending; Committed / Enrolled;
    Closed / Lost / On Hold.

-   Cada transición registra fecha, responsable, motivo, última
    actividad y próxima acción.

-   Permitir configuraciones por agencia y deporte, manteniendo
    estructura común para análisis agregado.

## 5.5 Comunicación y colaboración

-   Registrar emails, respuestas y contactos vinculados a atleta y
    programa.

-   Plantillas y borradores personalizados; aprobación humana antes de
    enviar.

-   Historial de conversación y tareas de seguimiento.

-   Vista compartida del proceso para el atleta, mostrando solo
    información autorizada.

-   La primera versión puede registrar emails manualmente y generar
    borradores; no requiere sincronización completa de correo.

## 5.6 Cierre

-   Registrar resultado y motivo.

-   Conservar historial autorizado.

-   Actualizar relación con la agencia y permisos.

-   Crear tareas finales y habilitar exportación/transferencia cuando
    proceda.

# 6. Navegación y pantallas

  -----------------------------------------------------------------------
  **Pantalla**                        **Contenido y objetivo**
  ----------------------------------- -----------------------------------
  Overview                            Resumen de cartera, tareas,
                                      procesos y alertas.

  My Athletes                         Cartera, filtros, asignaciones y
                                      estado.

  Athlete Workspace                   Athlete Passport, evaluación,
                                      vídeos, documentos, procesos, notas
                                      y permisos.

  Talent Discovery                    Búsqueda de candidatos y listas de
                                      prospectos.

  Recruiting Pipeline                 Kanban y tabla de procesos por
                                      estado.

  Universities & Coaches              Instituciones, programas y
                                      contactos.

  Communication                       Historial, plantillas y borradores.

  Tasks & Calendar                    Próximas acciones, responsables y
                                      fechas.

  Documents                           Metadatos, checklist, permisos y
                                      versiones.

  Analytics                           Actividad, conversiones, tiempos y
                                      resultados.

  Gala AI                             Asistente contextual y explicable.

  Settings                            Organización, equipo, roles,
                                      permisos e integraciones.
  -----------------------------------------------------------------------

Athlete Workspace debe reutilizar el Athlete Passport y añadir un
espacio de agencia privado. No crear una segunda ficha independiente del
atleta.

Recruiting Pipeline debe tener Kanban y Table. El detalle del proceso
debe mostrar historial, responsables, comunicaciones, fechas, documentos
pertinentes y próxima acción.

# 7. Funcionalidades y prioridades

  -----------------------------------------------------------------------
  **Funcionalidad**       **Prioridad**           **Valor**
  ----------------------- ----------------------- -----------------------
  My Athletes: alta,      MVP                     Cartera centralizada y
  invitación, búsqueda,                           continuidad.
  asignación, completitud                         
  y archivo                                       

  Talent Discovery:       MVP limitado            Conectar captación con
  filtros, listas,                                gestión.
  evaluación y origen del                         
  candidato                                       

  Recruiting Pipeline:    MVP                     Evitar procesos
  casos, estados, tareas,                         olvidados y dar
  fechas e historial                              visibilidad.

  Universities & Coaches  MVP                     Centralizar programas y
  CRM                                             relaciones.

  Communication Center    Fase 2                  Reducir cambios de
  integrado                                       herramienta.

  Document Vault avanzado Fase 2                  Gestión segura de
                                                  expedientes y
                                                  versiones.

  Analytics avanzado      Fase 2                  Medir rendimiento y
                                                  cuellos de botella.

  Gala AI contextual      Fase 2/3                Reducir trabajo
                                                  administrativo y apoyar
                                                  decisiones.

  Marketplace público,    Posterior               No desarrollar antes de
  NIL, automatizaciones                           validar demanda y
  complejas                                       controles.
  -----------------------------------------------------------------------

## 7.1 Gala AI

  -----------------------------------------------------------------------
  **Asistente**                       **Uso**
  ----------------------------------- -----------------------------------
  Profile Assistant                   Resume y mejora perfiles con datos
                                      autorizados.

  University Research                 Organiza información de programas y
                                      fuentes.

  Match Assistant                     Propone programas según criterios
                                      explícitos.

  Outreach Assistant                  Prepara borradores personalizados.

  Conversation Summary                Resume conversaciones.

  Pipeline Monitor                    Detecta procesos sin seguimiento.

  Document Assistant                  Identifica documentos pendientes.

  Agency Insights                     Resume actividad y cuellos de
                                      botella.
  -----------------------------------------------------------------------

-   No enviar mensajes sin aprobación humana.

-   No inventar estadísticas, requisitos o fuentes.

-   No convertir compatibilidad en garantías.

-   No usar datos sensibles para puntuar el valor de menores.

-   Mostrar fuentes, fecha y criterios que justifican recomendaciones.

# 8. Modelo de datos

  -----------------------------------------------------------------------
  **Entidad**                         **Propósito**
  ----------------------------------- -----------------------------------
  User                                Identidad de acceso.

  Organization                        Agencia u organización.

  Organization Membership             Relación usuario-organización y
                                      rol.

  Athlete Profile                     Identidad deportiva compartida.

  Athlete Sport Profile               Datos específicos de cada deporte.

  Agency Athlete Workspace            Espacio privado de la agencia.

  Representation Relationship         Relación de servicio o
                                      representación.

  Access Grant                        Permisos concedidos.

  Institution                         Universidad/institución.

  Sports Program                      Programa deportivo concreto.

  Coach Contact                       Entrenador o contacto.

  Recruiting Case                     Proceso atleta-programa-ciclo.

  Pipeline Stage                      Estado del proceso.

  Activity                            Interacción registrada.

  Task                                Acción pendiente.

  Document Metadata                   Información y estado documental.

  Verification Record                 Estado de verificación.

  Source Record                       Procedencia del dato.

  Audit Event                         Registro de acciones relevantes.
  -----------------------------------------------------------------------

No duplicar el Athlete Passport. Mantener separación de
tenant/organización en datos privados, autorización explícita para
compartir y registro de auditoría. El aislamiento debe existir en
backend, base de datos y almacenamiento, no solo en la interfaz.

# 9. Integraciones

  -----------------------------------------------------------------------
  **Integración**         **Fase**                **Motivo / cautela**
  ----------------------- ----------------------- -----------------------
  Importación CSV/Excel   MVP                     Migrar desde hojas de
                                                  cálculo.

  Exportación             MVP                     Portabilidad y
                                                  confianza.

  YouTube/Vimeo           MVP limitado            Referencias a vídeos
                                                  sin duplicar archivos.

  Google Workspace /      Fase 2                  Registro y
  Gmail                                           sincronización de
                                                  comunicaciones; revisar
                                                  permisos.

  Microsoft 365 / Outlook Fase 2                  Integración con
                                                  organizaciones.

  Google Calendar /       Fase 2                  Tareas y reuniones.
  Outlook                                         

  Stripe                  Al validar monetización Suscripciones y
                                                  facturación.

  Fuentes universitarias  Progresivo              Datos de programas y
                                                  plantillas con
                                                  trazabilidad.

  NCAA Eligibility Center No asumir integración   Usar enlaces/checklists
                                                  hasta confirmar acceso
                                                  oficial.

  APIs deportivas         Por deporte             Solo si disponibilidad,
                                                  licencias y calidad son
                                                  suficientes.
  -----------------------------------------------------------------------

No afirmar que existe una API pública de NCAA disponible para el
producto sin comprobarlo y contar con autorización.

# 10. Monetización y cliente pagador

No está decidido quién paga. La investigación debe comparar agencias,
clubes/academias, universidades, coaches/scouts, atletas/familias y
marcas.

  -----------------------------------------------------------------------
  **Segmento**            **Valor económico       **Obstáculo**
                          potencial**             
  ----------------------- ----------------------- -----------------------
  Agencias                Productividad, cartera  Competencia y
                          y procesos              sensibilidad al precio.

  Clubes/academias        Seguimiento de          Necesitan experiencia
                          múltiples deportistas   distinta.

  Universidades           Recruiting, scouting y  Compras institucionales
                          coordinación            y compliance.

  Coaches/scouts          Candidatos y            Presupuesto y adopción.
                          evaluaciones            

  Atletas/familias        Organización y          Confianza, capacidad de
                          orientación             pago y riesgo de cobrar
                                                  por acceso.

  Marcas                  Colaboraciones y        Necesitan volumen,
                          talento                 datos fiables y reglas
                                                  NIL.
  -----------------------------------------------------------------------

Modelos a investigar: suscripción por organización; precio por atleta
activo; modelo híbrido base + tramos de atletas/usuarios; licencias
institucionales. Hipótesis inicial para testear: modelo híbrido B2B con
agencias, sin declararlo ganador.

-   Mantener acceso básico del atleta gratuito como hipótesis.

-   No cobrar por desbloquear contactos ni por aparecer en búsquedas.

-   No cobrar por visualizaciones de perfiles.

-   No introducir comisiones por becas o colocaciones como modelo
    inicial.

-   Separar Gala Advisory y sus honorarios de las suscripciones de
    plataforma.

ScoutPath publica tarifas de 29 €, 149 € y 199 € mensuales en sus planes
para agencias; es referencia anunciada, no evidencia de ventas o
disposición real a pagar. Revisar precios vigentes antes de utilizar
esta comparación.

# 11. Métricas de éxito y validación

  -----------------------------------------------------------------------
  **Área**                            **Métrica**
  ----------------------------------- -----------------------------------
  Activación                          Tiempo desde alta hasta primer
                                      atleta gestionado.

  Adopción                            Usuarios activos por agencia y
                                      semana.

  Calidad                             Porcentaje de perfiles actualizados
                                      y datos con fuente.

  Gestión                             Procesos con responsable y próxima
                                      acción.

  Seguimiento                         Procesos sin actividad en el
                                      periodo definido.

  Comunicación                        Respuesta a contactos relevantes.

  Recruiting                          Conversión entre etapas y tiempo
                                      por etapa.

  Productividad                       Tiempo administrativo ahorrado.

  Retención                           Agencias que siguen usando el
                                      producto.

  Monetización                        Conversión a pago y renovación.

  Seguridad                           Incidentes, accesos indebidos y
                                      permisos incompletos.
  -----------------------------------------------------------------------

Propuesta de investigación, no validación realizada: entrevistar/probar
con 8--12 agencias y asesores, 4--6 coaches/profesionales universitarios
y 3--5 atletas/familias. Investigar herramientas actuales, volumen,
tiempo, errores, presupuesto, decisor de compra, gasto actual y
disposición a pagar mediante pruebas de uso y compromisos reales, no
solo opiniones.

# 12. Privacidad, menores y cumplimiento

## 12.1 Menores

La plataforma puede tratar datos de menores. En España, cuando el
tratamiento se basa en consentimiento, la AEPD indica que los menores de
14 años necesitan consentimiento de padres/tutores; mayores de esa edad
pueden consentir por sí mismos en ese ámbito, salvo que otra norma exija
asistencia. Esto no equivale a capacidad general para firmar cualquier
contrato. Para otros países deben revisarse las normas locales.

-   Verificación de edad y estado de autorización.

-   Consentimiento parental cuando proceda.

-   Permisos separados para perfil público, documentos, comunicación y
    discovery.

-   Revocación de autorizaciones.

-   Restricciones y salvaguardas en comunicaciones adulto-menor.

-   Registro de acciones relevantes.

-   Perfiles de menores no públicos por defecto.

## 12.2 Protección de datos

-   Definir responsable/encargado según cada tratamiento y finalidades.

-   Base jurídica por finalidad y acuerdos de tratamiento.

-   Política de conservación y eliminación.

-   Derechos de acceso, rectificación, supresión y portabilidad.

-   Transferencias internacionales y garantías aplicables.

-   Evaluación de impacto cuando proceda.

-   Revisar el rol de la plataforma si reutiliza datos para un
    marketplace propio.

## 12.3 Datos sensibles

Excluir del MVP historiales médicos, diagnósticos, lesiones detalladas y
biometría. Recoger solo datos necesarios para el recruiting inicial. Los
datos de salud tienen protección especial.

## 12.4 NCAA, agentes y NIL

-   Las reglas de recruiting varían por deporte, división y curso; no
    crear un calendario universal.

-   Versionar reglas y mostrar fuente/fecha; revisión humana para casos
    dudosos.

-   No certificar elegibilidad académica o deportiva.

-   Distinguir agencia de recruiting, asesor educativo, agente
    deportivo, representante comercial y profesional NIL.

-   La regulación de agentes puede variar por estado y jurisdicción.

-   NIL requiere lógica, contratos, permisos y controles separados; no
    tratarlo como una columna de ofertas.

Fuentes normativas y de referencia que deben revisarse antes de
implementar: https://www.aepd.es/ ·
https://www.ncaa.org/eligibility-center/ ·
https://www.ncaa.org/sports/2021/2/10/name-image-likeness.aspx. No
sustituye asesoramiento jurídico especializado.

# 13. Roadmap de Agent & Agency OS

  -----------------------------------------------------------------------
  **Fase**                            **Alcance**
  ----------------------------------- -----------------------------------
  Fase 1 -- Agency Core (MVP)         Organizaciones/miembros; roles y
                                      permisos; alta/invitación;
                                      vinculación Athlete Passport;
                                      cartera; asignaciones;
                                      universidades/programas/coaches;
                                      pipeline; tareas/actividad;
                                      dashboard; exportación y auditoría.

  Fase 2 -- Agency Collaboration      Vista compartida atleta; acceso
                                      familiar limitado; salas
                                      compartidas; mensajería;
                                      Gmail/Microsoft 365; calendarios;
                                      Document Vault avanzado; analítica.

  Fase 3 -- Agency Intelligence       Gala AI; matching explicable;
                                      alertas; inteligencia de programas;
                                      informes; automatización; datos
                                      deportivos.

  Fase 4 -- Ecosystem Expansion       White-label si hay demanda;
                                      multiagencia avanzada;
                                      integraciones institucionales;
                                      experiencias de
                                      universidades/coaches; NIL y
                                      marcas; expansión profunda
                                      multideporte.
  -----------------------------------------------------------------------

No incluir en MVP: red social completa, marketplace público, envío
masivo, puntuación del valor de atletas, predicción de becas, firma de
contratos, pagos de terceros, NIL marketplace o automatizaciones
complejas.

# 14. Criterios de aceptación del MVP

7.  Crear organización y miembros con roles diferentes.

8.  Crear invitación de atleta y vincularla con su Athlete Passport.

9.  Registrar relación autorizada atleta-agencia.

10. Asignar recruiter responsable.

11. Crear universidad, programa y contacto.

12. Abrir proceso de recruiting para atleta y programa.

13. Cambiar estado y registrar interacción.

14. Crear tarea con responsable y fecha.

15. Consultar historial del proceso.

16. Mostrar al atleta únicamente información autorizada.

17. Exportar información permitida y gestionar revocación.

18. Verificar que una segunda agencia no accede a los datos privados de
    la primera.

La prueba de aislamiento debe realizarse en backend, base de datos y
almacenamiento, no solo comprobando que la interfaz oculta botones.

# 15. Arquitectura global y separación de Gala Advisory

  -----------------------------------------------------------------------
  **Capa**                            **Responsabilidad**
  ----------------------------------- -----------------------------------
  Experiencias por usuario            Athlete; Agent & Agency; Coach &
                                      Scout; University; Family; Brand.

  Infraestructura compartida          Identidad; organizaciones;
                                      permisos; recruiting cases;
                                      comunicación; documentos;
                                      verificación; analytics; Gala AI.

  Gala Advisory                       Servicios personalizados,
                                      asesoramiento y proyectos
                                      contratados independientemente.
  -----------------------------------------------------------------------

La infraestructura debe permitir que universidad, agencia y atleta
compartan un proceso sin crear tres versiones de los mismos datos.
React/TypeScript/PostgreSQL/Supabase y almacenamiento privado son
opciones técnicas hipotéticas, no decisiones confirmadas ni capacidades
implementadas. Auditar el proyecto Lovable y backend actual antes de
elegir o migrar.

# 16. Decisiones pendientes

  -----------------------------------------------------------------------
  **Decisión**                        **Posición actual**
  ----------------------------------- -----------------------------------
  Primer segmento comercial           Investigar agencias y asesores; no
                                      declarar ganador.

  Primer deporte con datos profundos  Elegir por demanda y disponibilidad
                                      de datos.

  Acceso gratuito atleta              Hipótesis inicial.

  Precio B2B                          Probar modelo híbrido.

  Comunicación integrada              No incluir en MVP.

  Documentos académicos               Incorporar progresivamente con
                                      controles legales.

  Matching avanzado                   Esperar a datos fiables.

  Marketplace público                 No construir todavía.

  Arquitectura técnica definitiva     Auditar Lovable/backend antes de
                                      decidir.
  -----------------------------------------------------------------------

# 17. Estado de módulos y continuidad (actualizado en versión 2.0)

## Coach & Scout Experience

La siguiente especificación debe desarrollar la experiencia específica
de coaches universitarios y scouts independientes, no una copia del
panel de agencia.

-   Descubrir deportistas con filtros relevantes.

-   Evaluar candidatos y guardar informes.

-   Gestionar cartera y recruiting board.

-   Colaborar con staff y otros evaluadores.

-   Organizar necesidades de plantilla.

-   Mantener historial de contactos.

-   Consultar información fiable sin acceder a documentos privados
    innecesarios.

-   Aplicar reglas de recruiting según deporte, división y jurisdicción.

Decisión pendiente: valorar si coaches/scouts deben ser usuarios
gratuitos para aumentar la actividad de la red o si determinadas
organizaciones requieren licencias de pago.

# 18. Instrucción de continuidad para Claude (actualizada en versión 2.0)

Continúa con Coach & Scout Experience como siguiente módulo de
especificación, manteniendo este documento como contexto acumulativo. No
repitas Athlete Experience salvo para explicar dependencias. Después
desarrolla University Experience, Family Experience, Brand Experience,
experiencias transversales, arquitectura global, seguridad, privacidad,
modelo comercial y roadmap integrado.

Si el usuario solicita pasar de documentación a implementación, primero
inspecciona el estado real del repositorio y la aplicación. Devuelve un
informe de auditoría con lo existente, lo incompleto, riesgos,
dependencias y plan de cambios. No afirmes haber desplegado nada sin
verificarlo.

**THE GALA ALLIANCE**

**MODULE 03 · COACH & SCOUT EXPERIENCE**

Especificación estratégica y funcional

*Anexo incorporado a la especificación acumulativa v2.0 · 23 de
noviembre de 2026*

# 19. Alcance del módulo y relación con el producto existente

Coach & Scout Experience no debe ser un panel genérico para cualquier
persona que trabaje en deporte. Bajo las etiquetas "coach" y "scout"
conviven trabajos, incentivos y derechos de acceso distintos. El módulo
debe ofrecer experiencias diferenciadas sobre una infraestructura
compartida con Athlete Experience y Agent & Agency OS.

Este módulo cubre principalmente descubrimiento, evaluación, seguimiento
de prospectos y colaboración de staff. No pretende sustituir el sistema
de admisiones, compliance, gestión financiera, becas, elegibilidad
institucional o administración deportiva de una universidad. Esas
necesidades se desarrollarán en University Experience.

## 19.1 Arquetipos que no deben confundirse

  -----------------------------------------------------------------------
  **Arquetipo**           **Trabajo principal**   **Acceso y límites**
  ----------------------- ----------------------- -----------------------
  Coach universitario /   Identificar prospectos, Acceso a datos de
  recruiting staff        evaluar encaje,         atletas que hayan
                          organizar el recruiting autorizado su
                          board y coordinar al    descubrimiento o
                          staff.                  compartición; datos
                                                  internos del programa
                                                  solo para miembros
                                                  autorizados.

  Scout independiente /   Observar talento,       No obtiene acceso a
  evaluador               documentar evidencias y datos privados del
                          compartir informes o    atleta ni a boards
                          referencias con         universitarios por ser
                          organizaciones.         scout. La compartición
                                                  requiere autorización o
                                                  una base legítima
                                                  claramente definida.

  Coach de club /         Aportar contexto        Acceso limitado a los
  entrenador actual       deportivo, resultados,  datos que el atleta le
                          referencias y evolución autorice; no ve notas
                          del atleta.             privadas de agencia ni
                                                  evaluaciones internas
                                                  universitarias.
  -----------------------------------------------------------------------

Recomendación estructural: mantener una identidad de usuario y un
sistema de organizaciones/roles, pero habilitar tres modos de trabajo.
Una misma persona podría tener más de una relación profesional, pero los
permisos no deben heredarse automáticamente entre ellas.

# 20. Decisiones, hipótesis y recomendaciones

  -----------------------------------------------------------------------
  **Tipo**                            **Contenido**
  ----------------------------------- -----------------------------------
  Decisiones confirmadas              The Gala Alliance es global y
                                      multideporte, con entrada inicial
                                      en recruiting internacional hacia
                                      NCAA; Athlete Passport es la
                                      identidad compartida del atleta;
                                      Agent & Agency OS ya está
                                      especificado; la plataforma y Gala
                                      Advisory permanecen separadas; los
                                      permisos deben depender de rol,
                                      organización, relación y alcance.

  Hipótesis por validar               Los coaches universitarios podrían
                                      valorar una herramienta de
                                      recruiting y colaboración; los
                                      scouts independientes podrían
                                      actuar como usuarios de adquisición
                                      de talento; las universidades
                                      podrían pagar por herramientas de
                                      staff; permitir discovery gratuito
                                      podría aumentar la actividad de
                                      red. Ninguna de estas hipótesis
                                      está validada.

  Recomendaciones                     Separar las experiencias de coach
                                      universitario, scout independiente
                                      y coach personal; limitar discovery
                                      a atletas que hayan activado la
                                      visibilidad correspondiente;
                                      priorizar listas, evaluaciones con
                                      evidencia y recruiting board antes
                                      que marketplace; evitar
                                      puntuaciones universales de
                                      talento.
  -----------------------------------------------------------------------

Supuesto que debe cuestionarse: que añadir más coaches y scouts
automáticamente mejora el valor de la red. Sin datos de calidad,
consentimiento, contexto competitivo y mecanismos de reputación, más
participantes pueden generar ruido, spam y evaluaciones contradictorias.
El objetivo no es maximizar perfiles o contactos, sino aumentar la
utilidad y fiabilidad de cada interacción.

# 21. Problemas y trabajos del usuario (Jobs to Be Done)

  -----------------------------------------------------------------------
  **Problema**            **Trabajo que necesita  **Valor funcional**
                          completar**             
  ----------------------- ----------------------- -----------------------
  Prospectos dispersos    Encontrar y organizar   Menos duplicación y
  entre vídeo, email,     prospectos en un        pérdida de contexto.
  hojas y mensajes.       espacio de trabajo.     

  Datos deportivos sin    Entender quién publicó  Evaluaciones más
  fuente o contexto.      el dato, cuándo y bajo  defendibles y
                          qué condiciones.        comparaciones menos
                                                  engañosas.

  Evaluaciones subjetivas Usar criterios          Mejor discusión
  o inconsistentes entre  explícitos y guardar    interna; no convierte
  staff.                  evidencia por criterio. una opinión en verdad
                                                  objetiva.

  Dificultad para saber   Gestionar watchlists,   Continuidad del
  qué prospectos          recruiting board,       proceso.
  requieren acción.       responsables y          
                          siguientes pasos.       

  Poca visibilidad sobre  Relacionar prospectos   Priorizar búsquedas con
  necesidades de          con necesidades por     contexto de plantilla.
  plantilla.              posición, año y         
                          temporada.              

  Colaboración informal   Compartir informes y    Menos dependencia de
  entre coach, scout y    tareas con permisos y   conversaciones
  analista.               trazabilidad.           privadas.

  Riesgo de contactar sin Consultar referencias   Recordatorio operativo
  conocer restricciones.  de recruiting por       y reducción de errores;
                          deporte, división y     no certificación legal.
                          periodo.                
  -----------------------------------------------------------------------

# 22. Experiencia funcional y flujos principales

## 22.1 Alta, verificación y selección de modo

-   Crear cuenta con identidad personal y declarar el tipo de actividad:
    staff universitario, scout independiente o coach de club/atleta.

-   Verificar email y afiliación. Para universidades, comprobar
    manualmente institución y programa en el MVP; el dominio de email
    por sí solo no demuestra autoridad deportiva.

-   Asociar al usuario con una organización y asignar rol. La aprobación
    de un administrador de la organización debe ser necesaria para
    permisos internos.

-   Si una persona trabaja con varias organizaciones, cada membresía se
    administra por separado. Cambiar de contexto no mezcla datos ni
    permisos.

-   No permitir que un usuario se autodeclare coach universitario
    verificado sin revisión. Mostrar qué se ha verificado: identidad,
    afiliación, cargo o programa, sin confundir niveles.

## 22.2 Configuración del programa universitario

-   Seleccionar institución, deporte, equipo/programa,
    división/categoría y temporada.

-   Definir necesidades de plantilla de forma privada:
    posiciones/especialidades, año de incorporación, número orientativo
    de plazas y prioridades.

-   Añadir staff y permisos: head coach, assistant/recruiting coach,
    recruiting coordinator/director of operations, analyst/video staff,
    compliance viewer y read-only.

-   Registrar los criterios internos del programa. Los criterios pueden
    variar por deporte y no deben convertirse en un estándar global de
    The Gala Alliance.

-   Los datos de becas, presupuesto o estrategia interna deben quedar
    restringidos y fuera del perfil público del programa.

## 22.3 Discovery de atletas

La búsqueda debe devolver únicamente atletas que hayan activado el nivel
de visibilidad adecuado. Un perfil existente no equivale a
consentimiento para aparecer en un directorio ni para recibir mensajes.

  -----------------------------------------------------------------------
  **Filtro / dato**       **Uso previsto**        **Control**
  ----------------------- ----------------------- -----------------------
  Deporte,                Acotar la búsqueda a    Taxonomía por deporte;
  posición/especialidad y perfiles comparables.   no forzar métricas
  categoría                                       comunes.

  Año de graduación /     Relacionar prospectos   Fuente declarada o
  ciclo de incorporación  con temporadas.         académica; mostrar
                                                  fecha de actualización.

  Ubicación y sistema     Entender contexto       No inferir
  educativo               geográfico y académico. elegibilidad; recoger
                                                  solo lo necesario.

  Estadísticas y          Evaluar rendimiento     Mostrar competición,
  resultados              contextualizado.        fecha, fuente, unidad y
                                                  nivel de verificación.

  Vídeos y enlaces        Revisar material        Permisos de
                          deportivo.              visualización, origen y
                                                  fecha; no asumir
                                                  derechos de
                                                  reutilización.

  Preferencias del atleta Entender objetivos y    Compartición selectiva
                          destinos de interés.    controlada por el
                                                  atleta.

  Estado de discovery     Saber si el atleta      Permisos separados para
                          acepta ser descubierto  aparecer, compartir
                          o contactado.           detalles y recibir
                                                  contacto.
  -----------------------------------------------------------------------

No incluir en el MVP filtros por datos médicos, lesiones detalladas,
biometría, origen étnico, religión u otros atributos sensibles. Tampoco
utilizar características protegidas o proxies para puntuar el valor
deportivo de un menor. Cualquier atributo exigido por reglas de
elegibilidad o categoría deportiva requiere análisis jurídico y
funcional específico.

## 22.4 Watchlists y shortlist

-   Crear listas privadas por programa, temporada, deporte o
    responsable.

-   Guardar motivo de inclusión, prioridad interna, última revisión y
    próxima acción.

-   Permitir etiquetas configurables sin convertirlas en etiquetas
    visibles para el atleta o para otras organizaciones.

-   Evitar duplicados mediante Athlete ID y controles de coincidencia;
    no fusionar perfiles automáticamente cuando la identidad sea dudosa.

-   La shortlist no debe enviar señales públicas de interés ni revelar a
    otras agencias qué organizaciones están siguiendo al atleta.

## 22.5 Evaluación y scouting report

La evaluación debe ser una estructura de evidencias, no una nota mágica
que aparente precisión. Cada informe debe conservar quién observó, qué
observó, cuándo, en qué competición/contexto y con qué material.

  -----------------------------------------------------------------------
  **Campo**                           **Requisito**
  ----------------------------------- -----------------------------------
  Deporte y versión de rúbrica        Identificar deporte, especialidad,
                                      versión y fecha de la plantilla
                                      usada.

  Criterios                           Criterios específicos del deporte;
                                      ejemplos: técnica, táctica,
                                      ejecución, toma de decisiones o
                                      métricas físicas cuando sean
                                      pertinentes y lícitas.

  Observación                         Texto descriptivo que separe hechos
                                      observados de interpretación del
                                      evaluador.

  Evidencia                           Vídeo/enlace, minuto o fragmento,
                                      competición, fecha, resultado o
                                      fuente.

  Contexto                            Nivel de competición, rol,
                                      minutos/participación cuando sean
                                      relevantes y limitaciones de la
                                      muestra.

  Confianza y lagunas                 Indicar qué no se ha observado, qué
                                      dato falta y qué conclusión sería
                                      prematura.

  Visibilidad                         Privado del evaluador, compartido
                                      dentro de la organización o enviado
                                      mediante una acción autorizada.

  Historial                           Autor, fecha, cambios, versión y
                                      trazabilidad de modificaciones.
  -----------------------------------------------------------------------

No crear una puntuación única de "talento", "potencial" o "probabilidad
de llegar a NCAA". Si un programa utiliza escalas internas, deben ser
privadas, configurables, documentadas y no presentarse como una medida
objetiva o comparable entre deportes. Las comparaciones entre
evaluadores deben mostrar desacuerdos y contexto, no ocultarlos mediante
una media.

## 22.6 Recruiting board

-   Reutilizar el Recruiting Case definido en Agent & Agency OS:
    atleta + programa deportivo + temporada/ciclo.

-   Cada organización mantiene su pipeline privado. El board
    universitario no debe copiar ni revelar el pipeline privado de una
    agencia.

-   Mantener estados internos configurables por programa y un estado
    compartido mínimo solo cuando exista una razón y autorización para
    compartirlo.

-   Cada tarjeta incluye responsable, prioridad interna, última
    actividad, siguiente acción y enlaces a evaluación autorizada.

-   Permitir vistas Kanban y tabla, filtros por deporte, ciclo,
    posición, responsable y estado.

-   Registrar cierres y motivos con categorías internas; no compartir
    motivos sensibles con otras organizaciones por defecto.

Recomendación de modelo: un Recruiting Case común representa la relación
atleta-programa-ciclo; cada organización mantiene un Recruiting
Workspace Item privado, con sus estados, notas, responsables y tareas.
Las comunicaciones realmente enviadas pueden registrarse como eventos
compartidos según su naturaleza, pero la investigación interna y las
notas privadas no se comparten automáticamente.

## 22.7 Comunicación y contacto

-   MVP: registrar contacto manualmente, crear borradores y guardar
    plantillas; no sincronizar automáticamente email ni enviar campañas
    masivas.

-   Antes de habilitar contacto, comprobar visibilidad, permiso de
    contacto, edad/guardianía cuando proceda y restricciones
    configuradas para deporte, división, fecha y jurisdicción.

-   Para menores, aplicar salvaguardas de comunicación: canal
    controlado, registro de interacciones y participación de
    progenitor/tutor o adulto autorizado cuando corresponda a la
    política y legislación aplicables.

-   No permitir scraping de emails ni desbloqueo de datos de contacto
    mediante pago.

-   No enviar mensajes sin aprobación humana y no presentar un aviso
    automatizado como certificación de compliance.

## 22.8 Coach de club / entrenador actual

Este arquetipo necesita una experiencia mucho más ligera que el staff
universitario. Debe poder confirmar resultados, aportar referencias,
actualizar hitos deportivos o compartir vídeo cuando el atleta lo
autorice. No necesita ver el recruiting board privado, notas de agentes,
estrategia de plantilla ni conversaciones internas de una universidad.

La aportación de un coach debe quedar etiquetada como fuente y relación
declarada. Verificar que alguien es entrenador de un club no demuestra
automáticamente que sus estadísticas, valoraciones o afirmaciones sobre
un atleta sean correctas.

# 23. Navegación y pantallas

  -----------------------------------------------------------------------
  **Pantalla**            **Contenido y           **MVP**
                          propósito**             
  ----------------------- ----------------------- -----------------------
  Overview                Prospectos pendientes,  Sí
                          tareas, actividad       
                          reciente, listas y      
                          procesos con siguiente  
                          acción.                 

  Discover Athletes       Búsqueda de atletas con Sí, limitada
                          visibilidad activa y    
                          filtros por             
                          deporte/ciclo.          

  Watchlists              Listas privadas,        Sí
                          shortlist, prioridades  
                          y responsables.         

  Athlete Prospect        Athlete Passport        Sí
  Workspace               autorizado, evidencias, 
                          vídeos, informes y      
                          permisos visibles.      

  Evaluations             Plantillas, informes,   Sí, básico
                          criterios, evidencias,  
                          versiones e historial.  

  Recruiting Board        Kanban/tabla del        Sí
                          proceso                 
                          atleta-programa-ciclo   
                          con pipeline privado.   

  Program & Roster Needs  Equipo, temporada y     Básico
                          necesidades de          
                          plantilla.              

  Staff & Permissions     Miembros, roles,        Sí
                          invitaciones y alcance  
                          de acceso.              

  Communication Log       Contactos registrados,  Sí, manual
                          borradores y tareas de  
                          seguimiento.            

  Compliance Reference    Reglas y calendarios    Checklist manual
                          enlazados a fuente,     
                          fecha y ámbito.         

  Reports & Analytics     Actividad, tiempos de   Posterior
                          etapa, cobertura y      
                          resultados operativos.  

  Settings & Verification Afiliación,             Sí, básico
                          organización,           
                          integraciones,          
                          preferencias y          
                          auditoría.              
  -----------------------------------------------------------------------

La navegación debe adaptarse al arquetipo. Un scout independiente no
debería ver Program & Roster Needs si no pertenece a un programa
universitario; un coach de club no debería ver Recruiting Board
universitario. Ocultar menús no basta: las mismas restricciones deben
aplicarse en API, consultas, almacenamiento y exportaciones.

# 24. Datos y permisos

## 24.1 Entidades nuevas o ampliadas

  -----------------------------------------------------------------------
  **Entidad**                         **Propósito / relación**
  ----------------------------------- -----------------------------------
  Organization Membership             Membresía con rol y estado;
                                      reutilizada del módulo de agencia.

  Institution                         Universidad/institución; entidad
                                      compartida y deduplicada.

  Sports Program                      Programa deportivo asociado a
                                      institución y deporte.

  Team Season                         Equipo y temporada concreta.

  Program Roster Need                 Necesidades privadas por temporada,
                                      posición/especialidad y ciclo.

  Recruiting Case                     Relación común
                                      atleta-programa-temporada,
                                      reutilizada entre experiencias.

  Recruiting Workspace Item           Pipeline, notas, responsables y
                                      tareas privados por organización.

  Prospect List / Watchlist           Lista privada de prospectos y
                                      motivos de seguimiento.

  Evaluation Rubric / Criteria        Plantilla versionada de evaluación
                                      por deporte y organización.

  Evaluation Report                   Informe del evaluador,
                                      observaciones y conclusiones.

  Evaluation Evidence                 Vídeo, fragmento, competición,
                                      estadística, documento o fuente
                                      asociada.

  Contact Event                       Registro de interacción, canal,
                                      fecha, participantes y visibilidad.

  Access Grant                        Permiso explícito sobre campos,
                                      documentos o acciones.

  Verification Record / Source Record Estado, método, fuente, responsable
                                      y fecha de verificación.

  Compliance Rule Reference           Regla o calendario con deporte,
                                      división, jurisdicción, temporada,
                                      vigencia y fuente.

  Audit Event                         Registro de accesos, cambios,
                                      exportaciones, invitaciones y
                                      revocaciones.
  -----------------------------------------------------------------------

## 24.2 Matriz resumida de permisos

  -----------------------------------------------------------------------
  **Acción / dato** **Coach           **Scout           **Coach de club**
                    universitario**   independiente**   
  ----------------- ----------------- ----------------- -----------------
  Descubrir         Sí, solo perfiles Solo perfiles con Solo cuando el
  perfiles          visibles y        visibilidad       atleta lo
                    autorizados.      permitida.        autorice o exista
                                                        una relación
                                                        válida.

  Ver datos         No por defecto.   No.               No.
  privados de                                           
  agencia                                               

  Crear evaluación  Sí, dentro de su  Sí, en su espacio Aportación
  privada           programa.         privado.          limitada si el
                                                        atleta la
                                                        solicita.

  Compartir informe Dentro del staff  Solo a            Con el atleta o
                    autorizado; fuera destinatario      destinatario
                    solo mediante     autorizado y con  autorizado.
                    permiso.          alcance definido. 

  Ver necesidades   Sí, según rol.    No.               No.
  de plantilla                                          

  Contactar a       Solo con          No de forma       Según relación,
  menores           salvaguardas y    libre; canal      consentimiento y
                    reglas            autorizado y      política de
                    aplicables.       controles.        safeguarding.

  Exportar datos    Limitado por rol  Solo sus datos y  Solo información
                    y finalidad.      permisos          autorizada.
                                      concedidos.       
  -----------------------------------------------------------------------

La matriz es un punto de partida funcional, no un dictamen jurídico. Los
permisos deben evaluarse por acción, finalidad, tipo de dato, relación y
estado de la autorización. Un rol de "coach" no equivale a permiso
global sobre todos los atletas.

## 24.3 Separación de información

-   Athlete Passport: información compartida y controlada por el atleta
    según sus preferencias y permisos.

-   University Workspace: necesidades, board, estrategia, notas internas
    y evaluación del staff; aislado por institución/programa y rol.

-   Scout Workspace: listas e informes privados del scout; aislados por
    organización o cuenta individual.

-   Club Coach Contribution: datos aportados por el entrenador,
    identificados por fuente y compartidos con el alcance autorizado.

-   Shared Recruiting Case: registro común mínimo; no convierte las
    notas internas de una organización en información compartida.

-   Legal access rights: una etiqueta "internal" no elimina
    automáticamente los derechos legales de acceso del interesado.

# 25. Integraciones y dependencias

  --------------------------------------------------------------------------
  **Integración / fuente**   **Prioridad**           **Condición y cautela**
  -------------------------- ----------------------- -----------------------
  CSV/Excel                  MVP                     Importar prospectos,
                                                     listas y datos de
                                                     roster con validación,
                                                     deduplicación y
                                                     registro de origen.

  YouTube/Vimeo y enlaces de MVP limitado            Guardar referencias y
  vídeo                                              metadatos; respetar
                                                     privacidad, permisos y
                                                     derechos de uso.

  Calendarios                Fase 2                  Solo tras validar
  Google/Microsoft                                   flujos y permisos de
                                                     staff.

  Email Google/Microsoft     Fase 2                  Sincronización
                                                     selectiva;
                                                     consentimiento del
                                                     usuario y controles por
                                                     organización.

  Plataformas de             Por validar             No asumir APIs,
  vídeo/scouting                                     licencias ni permisos
                                                     de descarga. Integrar
                                                     solo con acceso
                                                     contractual o API
                                                     documentada.

  Datos                      Por deporte             Evaluar cobertura,
  estadísticos/federativos                           calidad, coste,
                                                     derechos de
                                                     redistribución y
                                                     frecuencia de
                                                     actualización.

  NCAA recruiting calendars  MVP como referencia     Mantener deporte,
                             enlazada                división, temporada,
                                                     fecha y fuente; no
                                                     asumir API ni
                                                     automatizar decisiones
                                                     legales.

  NCAA Eligibility Center    No asumir integración   Usar checklist y
                                                     enlaces oficiales; la
                                                     certificación
                                                     corresponde a NCAA
                                                     Eligibility Center.

  SSO institucional          Fase posterior          Requiere demanda
                                                     institucional,
                                                     arquitectura y acuerdos
                                                     de seguridad.
  --------------------------------------------------------------------------

# 26. Cumplimiento deportivo y reglas de recruiting

Las reglas de recruiting no pueden modelarse como un calendario
universal. La NCAA publica calendarios y periodos que varían por deporte
y división; distingue, entre otros, periodos de contacto, evaluación,
quiet y dead period. Las fechas de firma también varían por deporte y
periodo. La página oficial consultada para 2026-27 muestra calendarios
específicos por deporte y actualizaciones distintas, por lo que la
fuente y su fecha deben ser parte del dato.

-   Cada referencia normativa debe registrar organismo, jurisdicción,
    deporte, división/categoría, temporada, fecha de
    publicación/actualización, fecha de vigencia y URL oficial.

-   Si no existe una fuente actualizada o la regla no está clara, el
    producto debe mostrar "requiere revisión" y no dar una instrucción
    concluyente.

-   Las alertas son recordatorios operativos, no una certificación de
    que una actividad está permitida.

-   El usuario y la institución siguen siendo responsables de confirmar
    la interpretación con su compliance office o asesor especializado.

-   No automatizar ofertas, visitas, contactos, evaluaciones
    presenciales ni mensajes sensibles sin revisión de reglas y
    aprobación humana.

-   La elegibilidad académica/deportiva es distinta del interés de
    recruiting. The Gala Alliance no certifica elegibilidad ni sustituye
    a NCAA Eligibility Center.

Para estudiantes internacionales, los requisitos académicos y documentos
dependen de la división y del sistema educativo. La NCAA publica guías
por país/sistema y puede requerir expedientes oficiales y traducciones
certificadas. La plataforma debe ofrecer un checklist con fuentes y
fechas, no inferir ni garantizar elegibilidad.

Referencias NCAA actuales consultadas: Recruiting (incluye periodos y
calendarios 2026-27):
https://www.ncaa.org/eligibility-center/recruiting/ ; International
Student-Athletes:
https://www.ncaa.org/eligibility-center/initial-eligibility-requirements/international-student-athletes/
; Eligibility Center: https://www.ncaa.org/eligibility-center/

# 27. Privacidad, menores y seguridad

## 27.1 Protección de menores

-   Perfiles de menores no públicos por defecto. La visibilidad en
    discovery, el acceso a documentos y el permiso de contacto deben ser
    controles separados.

-   Implementar verificación de edad proporcional y minimizadora de
    datos; no almacenar documentos de identidad completos si basta con
    una señal de edad o verificación por proveedor.

-   Registrar quién autorizó qué, para qué finalidad, durante qué
    periodo y cómo se revoca.

-   Ofrecer información clara y adaptada a la edad; el menor debe
    entender qué se comparte y con quién.

-   Diseñar canales seguros para contacto entre adultos y menores, con
    registro, límites y participación de adultos autorizados cuando
    corresponda.

-   No permitir mensajes privados irrestrictos de scouts no verificados
    a menores.

-   No usar datos de rendimiento, vídeos o imágenes de menores para
    publicidad, entrenamiento de modelos o promoción sin base jurídica y
    permisos específicos.

En la UE, el artículo 8 del RGPD regula el consentimiento de menores
para servicios de la sociedad de la información ofrecidos directamente
al niño cuando el tratamiento se basa en consentimiento: el umbral
general del Reglamento es 16 años, y los Estados miembros pueden
reducirlo hasta un mínimo de 13. No debe confundirse con mayoría de
edad, capacidad contractual general o todos los tratamientos. La
legislación nacional aplicable debe comprobarse por país.

## 27.2 Datos sensibles y minimización

-   Excluir del MVP historiales médicos, diagnósticos, lesiones
    detalladas, datos genéticos y biometría.

-   No solicitar informes médicos ni resultados de pruebas clínicas para
    discovery o evaluación deportiva.

-   Limitar datos académicos a lo necesario para el proceso y separar
    documentos completos de indicadores o checklists.

-   Definir finalidades, base jurídica, plazos de conservación,
    encargados, transferencias internacionales y derechos.

-   Evaluar necesidad de una DPIA antes de tratar datos a escala de
    menores o realizar perfilado sistemático.

-   No reutilizar datos de recruiting para marketing, scoring comercial
    o entrenamiento de IA sin evaluación jurídica y transparencia
    específicas.

## 27.3 FERPA y relación con instituciones de EE. UU.

No asumir que todo dato de un prospecto está automáticamente cubierto
por FERPA ni que ningún dato lo está. La aplicabilidad depende de la
institución, de si está sujeta a FERPA, de la naturaleza del registro y
de cómo se mantiene y utiliza. La plataforma deberá definir contratos,
roles y controles con cada institución; una etiqueta interna no
sustituye el análisis jurídico.

## 27.4 Seguridad técnica mínima

-   Aislamiento multi-tenant real en backend y almacenamiento; pruebas
    automatizadas contra acceso cruzado.

-   RBAC combinado con atributos de contexto: organización, programa,
    relación con atleta, finalidad, consentimiento, edad y tipo de dato.

-   Acceso mínimo, enlaces temporales a documentos, cifrado en tránsito
    y reposo, registro de exportaciones y alertas de actividad anómala.

-   Revocación inmediata de membresías y grants; caducidad de
    invitaciones y sesiones cuando proceda.

-   Auditoría de lectura de documentos sensibles, exportaciones, cambios
    de visibilidad y acciones de contacto.

-   Retención y borrado con trazabilidad; backups y obligaciones legales
    deben contemplarse en el diseño.

-   Separar datos de producción y entornos de prueba; no utilizar
    perfiles reales de menores en demos.

# 28. Gala AI en Coach & Scout

La IA debe reducir trabajo administrativo y ayudar a revisar evidencias,
no decidir quién merece una oportunidad.

  -----------------------------------------------------------------------
  **Caso de uso**         **MVP / fase**          **Límites
                                                  obligatorios**
  ----------------------- ----------------------- -----------------------
  Búsqueda en lenguaje    Fase posterior          Traducir consulta a
  natural                                         filtros explícitos;
                                                  enseñar filtros
                                                  aplicados y resultados
                                                  excluidos.

  Resumen de Athlete      Fase 2                  Solo campos
  Passport                                        autorizados; citar
                                                  fuentes, fecha y datos
                                                  desconocidos.

  Borrador de scouting    Fase 2                  Separar observación y
  report                                          opinión; el evaluador
                                                  revisa y aprueba.

  Resumen de vídeo        Fase posterior          No inferir potencial,
                                                  carácter, salud ni
                                                  rasgos sensibles; no
                                                  sustituir evaluación
                                                  humana.

  Alertas de pipeline     Fase 2                  Detectar falta de
                                                  actividad o datos; no
                                                  recomendar decisiones
                                                  automáticas de
                                                  selección.

  Referencia de reglas    Fase posterior          Responder desde fuentes
                                                  versionadas; si la
                                                  fuente falta o está
                                                  caducada, abstenerse y
                                                  remitir a compliance.
  -----------------------------------------------------------------------

Prohibiciones de producto: ranking opaco de menores, predicción de
beca/contratación, inferencias médicas, recomendaciones basadas en
atributos protegidos, mensajes enviados automáticamente y decisiones de
selección sin intervención humana. Cualquier análisis de vídeo o
perfilado sistemático exige evaluación específica de calidad, sesgo,
privacidad y base jurídica.

# 29. Monetización: quién podría pagar y por qué

No existe evidencia en este proyecto de disposición a pagar ni de un
cliente institucional confirmado. La hipótesis debe investigarse por
separado para cada arquetipo.

  -----------------------------------------------------------------------
  **Segmento**      **Valor económico **Fricciones /    **Modelo a
                    potencial**       riesgo**          probar**
  ----------------- ----------------- ----------------- -----------------
  Universidad /     Ahorro de tiempo  Compra            Licencia anual
  programa          de staff,         institucional     por programa o
                    continuidad del   lenta,            institución;
                    recruiting,       compliance,       piloto pagado
                    evaluación y      seguridad,        limitado.
                    coordinación.     presupuesto y     
                                      sistemas          
                                      existentes.       

  Scout             Organización de   Presupuesto       Plan gratuito
  independiente     cartera, informes individual bajo y limitado +
                    y referencias     valor dependiente suscripción
                    profesionales.    de acceso a red.  profesional;
                                                        validar antes de
                                                        fijar límites.

  Club / academia   Seguimiento de    Puede necesitar   Licencia por
                    atletas y         gestión de equipo organización o
                    aportación de     más que           por equipo, solo
                    información       recruiting NCAA.  si el flujo se
                    verificada.                         diferencia
                                                        claramente.

  Coach personal    Compartir         Baja disposición  Acceso básico
                    resultados y      a pagar por uso   gratuito;
                    referencias con   ocasional.        herramientas
                    menos fricción.                     avanzadas solo si
                                                        existe demanda.

  Agencia           Recibir informes  Conflictos de     Incluir
                    autorizados y     interés, datos    colaboración
                    colaborar con     privados y        autorizada en su
                    scouts.           posible           plan; no cobrar
                                      duplicidad con    por desbloquear
                                      Agent OS.         al atleta.
  -----------------------------------------------------------------------

Recomendación para experimentación, no decisión: probar un piloto pagado
con uno o dos programas/universidades y un grupo de scouts
independientes, sin asumir que ambos segmentos comprarán el mismo
producto. Medir presupuesto real, proceso de compra, seguridad exigida y
coste de implementación. No cobrar por aparecer en búsquedas, por
ranking, por desbloquear contactos ni por acceso privilegiado a menores.

Mantener Gala Advisory separada: los servicios personalizados de
asesoramiento no deben camuflarse como funciones de software ni ser
requisito para que el usuario obtenga visibilidad o acceso básico a la
plataforma.

# 30. Métricas de éxito y validación

  -----------------------------------------------------------------------
  **Área**                **Métrica**             **Qué revela /
                                                  cautela**
  ----------------------- ----------------------- -----------------------
  Activación              Tiempo desde            Si el usuario llega a
                          verificación hasta      valor operativo sin
                          primera watchlist y     onboarding asistido.
                          primera evaluación.     

  Discovery               Búsquedas que terminan  No maximizar clics;
                          en shortlist con motivo medir utilidad y
                          registrado.             calidad.

  Calidad de datos        Porcentaje de datos con Un perfil completo no
                          fuente, fecha y nivel   es necesariamente
                          de verificación.        correcto.

  Evaluación              Informes con evidencia, No interpretar
                          contexto y versión de   puntuaciones como
                          rúbrica.                verdad objetiva.

  Colaboración            Staff activo, informes  Distinguir uso real de
                          compartidos             cuentas creadas.
                          autorizadamente y       
                          tareas completadas.     

  Pipeline                Procesos con            No premiar mover etapas
                          responsable y próxima   artificialmente.
                          acción; tiempo por      
                          etapa.                  

  Adopción de atletas     Porcentaje de perfiles  Medir revocaciones y
                          visibles que mantienen  motivos, no
                          permisos y datos        penalizarlos.
                          actualizados.           

  Seguridad               Accesos indebidos,      La ausencia de
                          incidentes, grants      incidentes reportados
                          caducados y solicitudes no prueba seguridad.
                          de derechos.            

  Compliance              Alertas revisadas,      No medir solo el número
                          reglas sin fuente       de alertas cerradas.
                          vigente y casos         
                          escalados.              

  Negocio                 Pilotos pagados,        No usar declaraciones
                          conversión, renovación, de interés como
                          coste de venta y        ingresos ni validación.
                          soporte.                
  -----------------------------------------------------------------------

## 30.1 Investigación recomendada

-   Entrevistar por separado a coaches universitarios, recruiting
    coordinators, scouts independientes y entrenadores de club.

-   Observar cómo gestionan hoy un prospecto desde el primer vídeo hasta
    la decisión de seguirlo o descartarlo.

-   Solicitar ejemplos anonimizados de hojas, informes y criterios
    reales; no pedir datos de menores identificables para la
    investigación inicial.

-   Probar un prototipo de discovery, watchlist y evaluación con tareas
    reales, no una demo libre sin objetivo.

-   Preguntar quién controla el presupuesto, qué herramientas se
    sustituirían, qué integración es imprescindible y qué requisitos de
    seguridad bloquearían una compra.

-   Probar compromiso real: piloto con alcance, responsable, calendario
    y, si es viable, precio. No confundir elogios con disposición a
    pagar.

# 31. Prioridades: MVP frente a fases posteriores

  -----------------------------------------------------------------------
  **Prioridad**           **Alcance**             **Razón**
  ----------------------- ----------------------- -----------------------
  MVP                     Verificación manual de  Resuelve el flujo
                          identidad/afiliación;   principal sin depender
                          modos separados;        de integraciones
                          programas básicos;      complejas.
                          discovery limitado a    
                          perfiles autorizados;   
                          watchlists;             
                          evaluaciones con        
                          rúbrica básica y        
                          evidencia; recruiting   
                          board privado; tareas;  
                          registro manual de      
                          contacto; roles, grants 
                          y auditoría; CSV.       

  Fase 2                  Colaboración de staff;  Aumenta coordinación y
                          comentarios y           reduce tareas
                          versiones; calendarios; repetitivas cuando
                          email selectivo; vídeo  exista uso.
                          con anotaciones;        
                          analítica operativa;    
                          importación de roster   
                          mejorada; fuentes       
                          deportivas licenciadas. 

  Fase 3                  Gala AI contextual;     Requiere datos fiables,
                          búsqueda semántica;     adopción y controles
                          resúmenes de informes;  maduros.
                          alertas avanzadas;      
                          reglas versionadas con  
                          revisión; SSO           
                          institucional.          

  Posterior /             Marketplace de scouts,  Riesgo alto de
  condicionado            reputación pública,     confianza, incentivos
                          NIL, pagos,             perversos, regulación y
                          automatización          calidad; no construir
                          avanzada, ranking,      sin evidencia.
                          predicción de talento o 
                          matching automatizado.  
  -----------------------------------------------------------------------

# 32. Criterios de aceptación del MVP

-   Un coach universitario solo accede al workspace de la
    institución/programa al que pertenece y ha sido aprobado.

-   Un scout independiente no puede consultar necesidades internas de
    plantilla ni datos privados de universidades.

-   Un coach de club solo puede aportar o consultar la información que
    el atleta haya autorizado.

-   Un atleta puede controlar por separado su aparición en discovery, la
    compartición de campos/documentos y el permiso de contacto.

-   La revocación de un permiso bloquea nuevos accesos y se refleja en
    enlaces/documentos compartidos según el diseño de retención.

-   Cada evaluación registra autor, fecha, versión de rúbrica, contexto
    y evidencia; no existe un score global obligatorio.

-   Cada organización mantiene su pipeline y notas privadas; una agencia
    no puede leer el board privado de una universidad y viceversa.

-   Un Recruiting Case puede relacionar atleta, programa y temporada sin
    duplicar Athlete Passport ni revelar workspaces privados.

-   Las reglas de recruiting muestran fuente, deporte, división,
    temporada y fecha de revisión; si falta información, el sistema
    indica que requiere revisión humana.

-   Los contactos a menores están sujetos a controles de edad, permisos
    y salvaguardas configuradas; no existe mensajería irrestricta de
    adultos desconocidos.

-   Las exportaciones y lecturas de documentos protegidos quedan
    auditadas.

-   Las pruebas automatizadas verifican aislamiento entre
    organizaciones, revocación, acceso a campos y acceso a
    almacenamiento, no solo visibilidad de botones.

-   Los perfiles reales de menores y los documentos sensibles no se usan
    en entornos de demostración o test.

# 33. Dependencias con módulos existentes y siguientes

  -----------------------------------------------------------------------
  **Módulo / componente**             **Dependencia o límite**
  ----------------------------------- -----------------------------------
  Athlete Experience                  Reutilizar Athlete Passport,
                                      preferencias de visibilidad,
                                      consentimientos, preferencias de
                                      contacto y relación con tutores; no
                                      duplicar perfiles.

  Agent & Agency OS                   Reutilizar Institution, Sports
                                      Program, Recruiting Case, Contact
                                      Event, Task, Source Record, Access
                                      Grant y Audit Event donde
                                      corresponda.

  University Experience (siguiente)   Ampliará el uso institucional a
                                      compliance, admissions,
                                      operaciones, administración
                                      deportiva, seguridad, compras e
                                      integraciones. No duplicar
                                      recruiting board del coach.

  Family Experience                   Añadirá representación y permisos
                                      de padres/tutores sin convertirlos
                                      en propietarios automáticos de
                                      todos los datos del atleta.

  Brand Experience                    Deberá estar separada de
                                      scouting/recruiting; las marcas no
                                      acceden a evaluaciones privadas ni
                                      datos de menores por defecto.

  Gala Advisory                       Servicios personalizados y
                                      contratos separados; nunca un
                                      permiso implícito dentro del
                                      software.
  -----------------------------------------------------------------------

# 34. Riesgos estratégicos y decisiones pendientes

  -----------------------------------------------------------------------
  **Riesgo / decisión**   **Por qué importa**     **Acción recomendada**
  ----------------------- ----------------------- -----------------------
  Demasiados tipos de     Genera permisos         Tres modos
  coach en una sola       incoherentes y          diferenciados con
  experiencia             navegación confusa.     infraestructura común.

  Discovery abierto antes Perfiles incompletos,   Acceso limitado por
  de tener masa crítica   spam y pérdida de       visibilidad y cohortes
                          confianza.              verificadas.

  Datos de rendimiento no La plataforma puede     Taxonomías por deporte
  comparables             crear falsa precisión.  y contexto de
                                                  evidencia.

  Notas internas y        La etiqueta privada no  Diseñar retención,
  derechos de acceso      resuelve obligaciones   transparencia y
                          legales.                respuesta a derechos
                                                  desde el inicio.

  Dependencia de fuentes  APIs, licencias y       MVP con importación
  deportivas externas     calidad pueden impedir  manual y enlaces;
                          el producto.            validar proveedores por
                                                  deporte.

  Reglas NCAA cambiantes  Una regla               Fuentes oficiales,
                          desactualizada puede    versionado, fecha y
                          inducir a error.        revisión humana.

  Compra universitaria    Puede alargar ventas y  Validar decisor,
  lenta                   exigir controles no     presupuesto, seguridad
                          previstos.              y piloto antes de
                                                  escalar.

  Conflictos de interés   Un mismo usuario puede  Membresías separadas,
  entre scout, agencia y  actuar para varias      declaración de rol y
  universidad             partes.                 barreras de datos.
  -----------------------------------------------------------------------

Decisiones que no deben cerrarse todavía: si coaches y scouts tendrán
acceso gratuito; si la universidad pagará por programa o institución;
qué deportes tendrán datos profundos; qué fuentes de estadísticas se
licenciarán; qué funciones de vídeo se integrarán; qué información de
evaluación será compartible con el atleta; y qué nivel de automatización
de reglas es jurídicamente viable.

# 35. Instrucciones actualizadas para Claude

19. Trata este archivo como especificación acumulativa v2.0: conserva el
    módulo Agent & Agency OS y añade Coach & Scout Experience sin
    duplicar Athlete Passport.

20. Antes de programar, inspecciona el repositorio, frontend, backend,
    base de datos, autenticación, storage, reglas RLS, integraciones y
    estado real del despliegue. No presupongas Supabase ni ninguna
    arquitectura no auditada.

21. Devuelve primero un informe de auditoría técnica y un mapa de
    componentes reutilizables. No migres ni reestructures backend sin
    justificarlo y definir rollback.

22. Implementa los tres arquetipos como experiencias y permisos
    diferenciados: university recruiting staff, independent scout y
    athlete/club coach.

23. Reutiliza Recruiting Case y entidades compartidas donde sea
    correcto; mantén workspaces y pipelines privados por organización.

24. Construye primero el flujo completo: verificación → discovery
    autorizado → shortlist → evaluación con evidencia → recruiting board
    → tarea/contacto registrado.

25. Implementa permisos en backend, base de datos y storage. Añade
    pruebas negativas de acceso cruzado, revocación y exportación.

26. No implementes marketplace, ranking de talento, predicción de becas,
    NIL ni IA decisoria en el MVP.

27. No inventes datos, APIs, calendarios ni validaciones. Toda regla
    externa debe tener fuente, fecha y ámbito.

28. Entrega cambios por etapas, con pruebas, limitaciones y lista de
    funcionalidades realmente implementadas. No afirmes que se ha
    desplegado nada sin verificarlo.

# 36. Fuentes oficiales consultadas y límites

NCAA Recruiting: https://www.ncaa.org/eligibility-center/recruiting/ ---
fuente para periodos, calendarios, actividades de recruiting y fechas de
firma. Consultada el 23 de noviembre de 2026. Las reglas cambian por
deporte, división y temporada.

NCAA International Student-Athletes:
https://www.ncaa.org/eligibility-center/initial-eligibility-requirements/international-student-athletes/
--- fuente para requisitos y documentación de estudiantes
internacionales. La autoridad de certificación corresponde a NCAA
Eligibility Center.

NCAA Eligibility Center: https://www.ncaa.org/eligibility-center/ ---
explica cuentas y rutas de elegibilidad según división y condición del
estudiante.

Reglamento (UE) 2016/679, artículos 8 y 9:
https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=celex:32016R0679 ---
consentimiento de menores para servicios de la sociedad de la
información y categorías especiales de datos. El artículo 8 no establece
una mayoría de edad general.

European Data Protection Board, Children:
https://www.edpb.europa.eu/topics/key-gdpr-concepts/children_en ---
protección reforzada y transparencia adaptada a menores.

European Data Protection Board, Statement 1/2025 on Age Assurance:
https://www.edpb.europa.eu/news/edpb-adopts-statement-on-age-assurance-creates-task-force-ai-enforcement-and-gives_en
--- principios de proporcionalidad y minimización para verificación de
edad.

U.S. Department of Education, FERPA: https://studentprivacy.ed.gov/ferpa
--- referencia oficial para derechos y tratamiento de education records.
La aplicabilidad a cada caso requiere análisis específico.

Estas fuentes respaldan el diseño de cautelas y referencias, pero no
sustituyen asesoramiento jurídico, revisión de compliance de cada
universidad ni validación de las reglas aplicables a cada deporte y
jurisdicción.

# 37. Próximo módulo

El siguiente módulo será University Experience. Debe cubrir la
experiencia institucional más allá del trabajo diario del coach:
athletics department, admissions/international admissions, compliance,
operaciones, administración de plantilla, seguridad, procurement,
reporting e integraciones. Debe reutilizar los procesos de Coach & Scout
Experience sin duplicarlos.

Después se desarrollarán Family Experience, Brand Experience y las
experiencias transversales. La arquitectura global, el modelo de
seguridad, el modelo comercial y el roadmap integrado se cerrarán cuando
estén especificados los módulos principales y sus dependencias.

**THE GALA ALLIANCE**

**MODULE 04 · UNIVERSITY EXPERIENCE**

*Especificación estratégica y funcional · versión acumulativa 3.0 · 30
de noviembre de 2026*

# 38. Alcance y principio de diseño

University Experience amplía el trabajo de Coach & Scout Experience
hacia las funciones institucionales que rodean el recruiting:
compliance, admissions/international admissions, operaciones deportivas,
coordinación, seguridad, compras y reporting. No debe convertirse en un
sistema de información estudiantil (SIS), CRM institucional universal ni
sustituto de sistemas oficiales de elegibilidad o admissions.

Principio: una universidad no es un usuario único. Es una organización
con programas deportivos, departamentos y responsabilidades distintas.
La plataforma debe permitir colaboración sin conceder acceso
institucional indiscriminado.

# 38.1 Decisiones, hipótesis y recomendaciones

  -----------------------------------------------------------------------
  **Tipo**                            **Contenido**
  ----------------------------------- -----------------------------------
  Confirmado                          Entrada inicial en recruiting
                                      internacional hacia NCAA;
                                      experiencias de coach/scout y
                                      agencia ya especificadas; Athlete
                                      Passport compartido; workspaces
                                      privados por organización; Gala
                                      Advisory separada.

  Hipótesis                           Las universidades podrían valorar
                                      coordinación interdepartamental,
                                      trazabilidad y reducción de trabajo
                                      manual; podrían exigir seguridad,
                                      procurement e integración antes de
                                      comprar. No hay validación de
                                      compradores ni disposición a pagar
                                      documentada.

  Recomendación                       Diseñar primero una capa de
                                      coordinación institucional ligera y
                                      conectada al recruiting existente.
                                      No desarrollar un SIS, gestión de
                                      becas o expediente académico
                                      completo en el MVP.
  -----------------------------------------------------------------------

Supuesto a cuestionar: que la universidad comprará porque el coach
encuentra útil el recruiting board. El usuario, decisor presupuestario,
responsable de seguridad y responsable de compliance pueden ser personas
distintas; la utilidad individual no demuestra viabilidad de compra
institucional.

# 39. Arquetipos y trabajos principales

  -----------------------------------------------------------------------
  **Arquetipo**           **Trabajo**             **Límite**
  ----------------------- ----------------------- -----------------------
  Athletics / Sports      Coordinar programas,    No necesita acceso
  Department Operations   responsables, tareas,   automático a notas
                          calendarios y procesos  privadas de evaluación
                          entre equipos.          ni a todos los datos
                                                  del atleta.

  Compliance Officer      Consultar referencias   La plataforma no emite
                          aplicables, registrar   dictámenes ni certifica
                          revisiones y escalar    cumplimiento.
                          dudas.                  

  Admissions /            Gestionar checklist de  No sustituye admissions
  International           documentos y estado de  ni debe recibir
  Admissions              revisión relacionado    documentos por defecto
                          con candidatos          sin finalidad y
                          autorizados.            permiso.

  International Student   Coordinar pasos         Evitar recopilar datos
  Support                 administrativos y       migratorios o sensibles
                          orientación de          que no sean necesarios.
                          estudiantes             
                          internacionales.        

  Procurement / IT /      Evaluar proveedor,      No debe acceder a
  Security                contrato, seguridad,    expedientes de atletas
                          accesibilidad,          durante evaluación del
                          integraciones y         proveedor.
                          riesgos.                

  Athletics Leadership /  Ver indicadores         Los informes deben
  Department Head         agregados de actividad, respetar permisos y
                          carga operativa y       evitar exponer notas
                          procesos.               individuales
                                                  innecesarias.
  -----------------------------------------------------------------------

# 40. Flujos institucionales

## 40.1 Alta y configuración de institución

-   Crear o reclamar la entidad Institution; verificarla mediante
    revisión manual y evidencia institucional.

-   Crear Sports Programs vinculados a institución y temporadas; no
    inferir que todos los programas comparten reglas o personal.

-   Designar administrador institucional y responsables por módulo.

-   Configurar política de acceso, retención, exportación, contacto con
    menores y proceso de incidentes.

-   Completar evaluación de proveedor y acuerdo de tratamiento antes de
    cargar datos reales, cuando corresponda.

## 40.2 Coordinación de recruiting y compliance

-   El coach crea o actualiza un Recruiting Case en su workspace.

-   Si necesita revisión institucional, genera una tarea de compliance
    con el mínimo contexto necesario y destinatario asignado.

-   Compliance registra estado: pendiente, necesita información,
    revisado o escalado; añade referencia y fecha.

-   La resolución no cambia automáticamente el pipeline deportivo ni
    declara elegibilidad.

-   El coach recibe la respuesta autorizada y conserva la
    responsabilidad de confirmar cualquier interpretación aplicable.

## 40.3 Checklist internacional / admissions

La plataforma puede mostrar un checklist configurable de pasos y
documentos requeridos por la institución, país/sistema educativo y
ciclo. El checklist debe distinguir "solicitado", "recibido", "revisión
pendiente", "aceptado por la institución" y "no aplicable". No debe
etiquetar al atleta como elegible ni sustituir las decisiones oficiales.

-   Usar primero estados y metadatos; almacenar documentos solo si
    existe necesidad clara, permiso, base jurídica y controles
    adecuados.

-   Mostrar quién solicita cada documento, para qué finalidad, quién
    puede verlo y cuándo se eliminará.

-   No copiar expedientes completos a un workspace de recruiting por
    comodidad.

-   Permitir que admissions mantenga su propio estado y que el staff
    deportivo vea solo el indicador mínimo autorizado.

## 40.4 Reporting y liderazgo

Los paneles institucionales deben mostrar métricas agregadas y
operativas: procesos por etapa, tareas vencidas, tiempos de revisión,
cobertura de datos y actividad por programa. No deben revelar
evaluaciones privadas, motivos sensibles de descarte ni datos de menores
a usuarios con acceso solo ejecutivo.

# 41. Navegación y pantallas

  -----------------------------------------------------------------------
  **Pantalla**            **Función**             **MVP**
  ----------------------- ----------------------- -----------------------
  Institution Overview    Programas, tareas       Sí, básico
                          institucionales         
                          pendientes, revisiones  
                          y alertas operativas.   

  Programs & Seasons      Instituciones,          Sí
                          deportes, equipos,      
                          temporadas y            
                          responsables.           

  Compliance Queue        Solicitudes de          Sí, manual
                          revisión, fuente        
                          normativa, estado,      
                          responsable y escalado. 

  International Checklist Pasos/documentos        Prototipo limitado
                          configurables y estados 
                          autorizados.            

  Operations Tasks        Tareas                  Sí
                          interdepartamentales    
                          con propietario,        
                          vencimiento y           
                          visibilidad.            

  Institutional Reports   Métricas agregadas con  Fase 2
                          filtros por programa y  
                          periodo.                

  Vendor & Security       Documentación del       Fase 2
  Center                  proveedor, controles,   
                          contactos y solicitudes 
                          de seguridad.           

  Access & Audit          Membresías, permisos,   Sí, esencial
                          exportaciones, accesos  
                          y eventos auditables.   
  -----------------------------------------------------------------------

La navegación institucional debe ser modular: una universidad que solo
usa recruiting no debe tener que activar admissions o compliance. La
ausencia de un módulo no debe crear un estado ficticio de "completado".

# 42. Modelo de datos y permisos

  -----------------------------------------------------------------------
  **Entidad**                         **Uso**
  ----------------------------------- -----------------------------------
  Institution Membership              Relación de usuario con
                                      institución, rol, estado y alcance.

  Department / Unit                   Unidad funcional opcional; evita
                                      codificar toda la organización como
                                      Athletics.

  Institution Policy                  Política de acceso, retención,
                                      exportación, safeguarding y
                                      aprobación.

  Compliance Review                   Solicitud, tema, responsable,
                                      estado, referencia, fecha y
                                      decisión documentada.

  Document Request                    Documento solicitado, finalidad,
                                      titular, destinatarios, estado y
                                      vencimiento.

  Document Metadata                   Tipo, fuente, fecha, permisos,
                                      estado y ubicación; separar
                                      metadatos del archivo.

  Checklist Template / Item           Plantilla versionada por
                                      institución, ciclo y contexto.

  Institution Task                    Tarea interdepartamental con
                                      prioridad, responsable, plazo y
                                      audiencia.

  Institution Report Snapshot         Indicadores agregados y fecha de
                                      cálculo; sin exponer registros
                                      subyacentes a quien no tiene
                                      permiso.

  Vendor Review                       Estado de evaluación de seguridad,
                                      privacidad, accesibilidad, contrato
                                      y subprocesadores.
  -----------------------------------------------------------------------

# 42.1 Reglas de acceso

-   Los permisos combinan rol, institución, unidad, programa, relación
    con el caso y tipo de dato.

-   Compliance ve solo los casos enviados a su cola y los campos
    necesarios para revisarlos.

-   Admissions ve únicamente candidatos y documentos autorizados para su
    proceso.

-   Liderazgo accede a agregados; el acceso a registros identificables
    requiere una función y justificación explícitas.

-   IT/procurement accede a información del proveedor, no a perfiles
    deportivos de atletas.

-   Toda exportación institucional debe registrar usuario, finalidad
    declarada, alcance y fecha.

-   Las decisiones de acceso deben aplicarse en backend, base de datos y
    almacenamiento, no solo en la interfaz.

# 43. Integraciones y dependencias

  -----------------------------------------------------------------------
  **Sistema**             **Enfoque**             **Prioridad / cautela**
  ----------------------- ----------------------- -----------------------
  SIS / admissions CRM    Enlace o integración    Posterior; requiere
                          limitada de estados;    acuerdos, API y
                          evitar replicar         revisión de privacidad.
                          expedientes.            

  SSO / identidad         SAML/OIDC si la demanda Fase 2; no bloquear MVP
  institucional           y capacidad técnica lo  sin evidencia.
                          justifican.             

  Google/Microsoft        Tareas y calendarios    Fase 2; scopes mínimos
  Calendar y email        selectivos.             y consentimiento.

  NCAA / Eligibility      Referencias oficiales y MVP como enlaces y
  Center                  checklist; no asumir    fuente fechada.
                          API.                    

  Sistemas de compliance  Exportación             Solo tras descubrir
  internos                estructurada o enlace   procesos reales y
                          de caso.                requisitos.

  Document management     Enlaces controlados o   Decidir por
                          almacenamiento propio   sensibilidad,
                          con controles.          residencia, retención y
                                                  coste.

  HR / procurement /      No integrar             Fuera de alcance salvo
  finance                 inicialmente.           caso institucional
                                                  validado.
  -----------------------------------------------------------------------

Dependencia crítica: antes de prometer integración, identificar sistema
concreto, propietario, API disponible, permisos, coste, contrato,
residencia de datos y soporte. "La universidad usa Microsoft" no
equivale a una integración viable.

# 44. Seguridad, privacidad y cumplimiento

-   Separar datos de recruiting, admissions y compliance por finalidad y
    permisos; no crear un expediente institucional único por
    conveniencia.

-   Realizar análisis de roles de responsable/encargado y acuerdos
    aplicables antes de tratar datos de institución o menores.

-   Definir minimización, retención, borrado, exportación, derechos y
    transferencias internacionales.

-   Aplicar controles reforzados a documentos académicos,
    identificadores, datos de menores y cualquier información
    migratoria.

-   No usar datos institucionales para entrenar modelos ni para
    analítica entre clientes sin base jurídica, transparencia y
    controles contractuales.

-   Mantener historial de fuentes y versiones para referencias de
    compliance; alertar si una fuente está caducada o no revisada.

-   Preparar evaluación de seguridad y privacidad para procurement, sin
    afirmar certificaciones que no existan.

Riesgo FERPA: la aplicabilidad depende del tipo de institución, registro
y relación contractual. No debe resolverse mediante una etiqueta
genérica ni suponerse que una plataforma externa puede tratar todos los
datos educativos. Requiere revisión legal por caso y acuerdos
institucionales.

# 45. Monetización institucional: hipótesis y pruebas

  -----------------------------------------------------------------------
  **Hipótesis de          **Valor posible**       **Prueba necesaria**
  comprador**                                     
  ----------------------- ----------------------- -----------------------
  Programa deportivo      Coordinación y          Piloto con flujo real,
                          continuidad del         decisor y presupuesto;
                          recruiting.             comparar con
                                                  herramientas actuales.

  Athletics department    Visibilidad agregada y  Confirmar dolor entre
                          procesos compartidos.   programas y si existe
                                                  presupuesto central.

  Compliance office       Cola trazable de        Validar que no duplica
                          consultas y             sistema oficial ni
                          referencias.            aumenta responsabilidad
                                                  percibida.

  Admissions /            Checklist y             Validar límites de
  international office    coordinación de         datos, proceso
                          documentos.             existente y propiedad
                                                  del caso.

  Licencia institucional  Gobernanza y módulos    Solo tras demanda
  completa                múltiples.              demostrada, requisitos
                                                  de seguridad y ciclo de
                                                  compra conocido.
  -----------------------------------------------------------------------

Recomendación: no fijar todavía precio por atleta ni por institución.
Investigar si el valor se concentra en un programa, en operaciones
centrales o en una función concreta. Un piloto pagado debe tener
alcance, criterios de éxito, responsable, duración y salida de datos
definida. No tratar una carta de interés como ingreso o validación.

# 46. Métricas y criterios de aceptación

-   Tiempo de resolución de solicitudes de compliance, segmentado por
    tipo y sin premiar cierres prematuros.

-   Porcentaje de tareas institucionales con responsable, vencimiento y
    estado actualizado.

-   Tiempo y tasa de finalización de checklists, distinguiendo
    documentos recibidos de aceptados.

-   Uso por unidad y programa, con análisis de usuarios activos y tareas
    completadas.

-   Número de accesos indebidos, exportaciones anómalas, grants vencidos
    y solicitudes de derechos.

-   Coste de implementación, soporte y ciclo de compra por institución.

-   Un administrador puede crear institución, unidad, programa y
    temporada con permisos separados.

-   Una solicitud de compliance solo muestra los campos necesarios a los
    revisores autorizados.

-   Un usuario de admissions no puede abrir notas privadas de scouting
    ni el pipeline de agencia.

-   Un usuario de procurement/security no puede acceder a perfiles de
    atletas por defecto.

-   Un ejecutivo ve métricas agregadas y no puede reidentificar
    registros mediante filtros triviales.

-   Los documentos tienen finalidad, destinatarios, estado y política de
    retención visibles para administradores autorizados.

-   La plataforma distingue checklist operativo, decisión institucional
    y certificación externa.

-   Las pruebas verifican aislamiento, exportación, revocación y accesos
    al almacenamiento.

# 47. Prioridad MVP y fases

  -----------------------------------------------------------------------------------
  **Fase**                **Incluye**                         **Excluir**
  ----------------------- ----------------------------------- -----------------------
  MVP institucional       Institución/programas/temporadas;   SIS, admissions CRM,
  mínimo                  membresías y roles; tareas; cola    gestión de becas,
                          manual de compliance; referencias   pagos, firma
                          enlazadas y fechadas; auditoría;    electrónica,
                          checklist simple sin expediente     automatización legal,
                          documental complejo.                integración profunda.

  Fase 2                  Reporting agregado, SSO,            Replicación total de
                          integraciones selectivas, gestión   sistemas
                          documental controlada, flujos de    institucionales.
                          aprobación configurables.           

  Posterior condicionado  Módulos avanzados de admissions,    Cualquier función sin
                          analítica interinstitucional        caso de uso, comprador,
                          autorizada, integraciones           base jurídica y datos
                          certificadas.                       fiables.
  -----------------------------------------------------------------------------------

# 48. Próximos módulos y decisiones

Siguiente módulo: Family Experience. Debe resolver participación de
padres/tutores, representación, autorizaciones y comunicación sin asumir
que la familia es propietaria de todos los datos del atleta ni que el
atleta es siempre menor. Después: Brand Experience, experiencias
transversales y arquitectura/modelo comercial/roadmap integrado.

Decisiones pendientes: qué instituciones y deportes se investigarán
primero; qué flujo institucional es suficientemente doloroso para un
piloto; si compliance es usuario, comprador o solo destinatario; qué
documentos deben residir en la plataforma; y qué integraciones son
imprescindibles frente a "deseables".

# 49. Instrucciones de continuidad para Claude

-   Trata esta versión 3.0 como acumulativa: conserva Athlete, Agent &
    Agency, Coach & Scout y añade University Experience sin duplicar
    Recruiting Case ni Athlete Passport.

-   Audita el repositorio y las capacidades reales antes de diseñar
    integraciones; no presupongas backend, proveedores, APIs ni
    despliegue.

-   Implementa primero institución/programas, roles, tareas y cola
    manual de compliance; no construyas un SIS.

-   Mantén separadas las vistas de recruiting, compliance, admissions y
    procurement mediante permisos backend y pruebas negativas.

-   No almacenes documentos académicos completos hasta justificar
    necesidad, base jurídica, retención y controles.

-   No declares elegibilidad, cumplimiento NCAA ni aceptación de
    admissions. Muestra fuentes, estados y responsabilidad humana.

-   Entrega cada fase con pruebas, límites y estado real de
    implementación; no inventes validaciones ni clientes.
