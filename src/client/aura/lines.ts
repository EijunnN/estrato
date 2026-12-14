import { HORIZON_LINES } from "../horizon/lines";

export const lines = {
  ...HORIZON_LINES,
  phase8:
    "La estación está lista para recibirnos. Abre el control orbital junto a un poste eléctrico, construye el puerto y prepara la lanzadera Aurora.",
  arrival:
    "Acoplamiento confirmado. Bienvenido a la estación Estrato. El traje activará sus propulsores en cuanto cruces la esclusa.",
  discovery:
    "Lectura confirmada. La energía de la singularidad supera toda la producción de nuestra colonia. Lleva los resultados al nexo.",
  horizon: "El consejo ha recibido las mediciones. Autorizado el proyecto Horizonte de Sucesos.",
  delivery: "Para completar la automatización, lleva los lingotes de la fundidora al nexo o a un almacén.",
  connect: "Selecciona la entrada del nexo o de un almacén. El material irá desde la salida hasta esa entrada.",
  online: "Enlace orbital establecido. Sistemas del traje en línea.",
  collect: "Necesitaremos más materiales para el siguiente plano. Sigue el marcador del visor.",
  intro:
    "Soy Aura, la inteligencia de tu traje. Nuestra misión es construir una estación orbital para investigar la singularidad.",
  crew: "Tu equipo ya tiene instalaciones en marcha. Vamos a conocer la colonia y a buscar dónde puedes ayudar.",
  move: "Camina unos pasos y mira a tu alrededor. Tu visor señalará el siguiente destino.",
  scan: "Usa el escáner para localizar los minerales que hay bajo la superficie.",
  ore: "La ferrita sirve para fabricar tus primeras máquinas. Mantén pulsado el botón izquierdo sobre el depósito para extraerla.",
  branches: "Busca ramas en el suelo. Sirven para construir máquinas y alimentar el generador.",
  extractor: "El extractor recoge mineral por ti. Fabrícalo y colócalo sobre un depósito de ferrita.",
  generator: "Necesitamos electricidad. Instala un generador cerca del extractor y deja espacio para la fundidora.",
  wire: "Tiende un cable desde el generador hasta la máquina para darle energía.",
  fuel: "El generador necesita combustible. Ábrelo y carga ramas, troncos o carbón.",
  smelter: "La fundidora convierte la mena en lingotes. Colócala frente a la salida del extractor.",
  load: "Recoge la mena del extractor y cárgala en la fundidora. Pronto automatizaremos este trayecto.",
  take: "Ya tenemos lingotes. Recógelos para investigar nuevas tecnologías.",
  nexus: "El nexo es el centro de investigación y entrega de la colonia. Construye uno cerca de la fábrica.",
  research:
    "Selecciona Logística básica en el árbol tecnológico. Entrega lingotes de ferrita en el nexo para desbloquear las cintas.",
  belt: "Fabrica cintas y conecta la salida del extractor con la entrada de la fundidora.",
  inlet: "Ahora busca la entrada de la fundidora. Las bocas deben quedar orientadas hacia el trazado.",
  success: "La primera ruta está conectada. Con energía y espacio libre, el mineral llegará solo a la fundidora.",
  visit: "Abre una máquina para comprobar sus entradas, su producción y su conexión eléctrica.",
  phase1: "Tu objetivo es automatizar el primer cargamento. Consulta el nexo para ver qué falta.",
  phase2: "Llegó la hora de procesar fluidos. Equipa un respirador antes de explorar el páramo tóxico.",
  phase3: "Usa trenes y drones para conectar las instalaciones más alejadas de la colonia.",
  phase5:
    "La estación ha detectado fluctuaciones gravitacionales. Usa un extractor profundo para obtener iridio y helio tres. Necesitamos núcleos cuánticos para investigar la singularidad.",
  phase6:
    "La estación necesita reservas de energía. Construye una central de fusión y una central de antimateria. Después envía celdas y cápsulas desde el nexo.",
  phase7:
    "La estación ha medido anomalías gravitacionales en la superficie. Sintetiza cristales gravitónicos y forja con ellos bobinas y estabilizadores. Desde hoy, la gravedad es una elección.",
  departure:
    "La nave de tránsito ya se ensambla en la estación. Muy pronto podremos abandonar la superficie del planeta.",
  anomaly:
    "Estás dentro de una anomalía gravitacional. Aquí las rocas flotan y tu peso disminuye. Recoge los cristales gravitónicos que orbitan a su alrededor.",
  lowgrav: "Has entrado en un campo de gravedad alterada. Saltarás más alto y caerás más despacio.",
  phase4: "Ya podemos preparar el envío orbital. Revisa los componentes del último cargamento en el nexo.",
  complete: "La estación está operativa. Desde aquí seguiremos investigando la singularidad.",
  danger: "Detecto una atmósfera tóxica. Retrocede hasta tener un respirador equipado.",
  power: "Esta máquina necesita electricidad. Comprueba los cables y la capacidad de generación.",
  stuck: "Si te falta un material, abre su ficha en el códice para ver cómo conseguirlo.",
  full: "Tu inventario está lleno. Guarda materiales en un almacén antes de continuar.",
  bad: "Revisa la indicación del visor. Te dirá qué impide construir aquí.",
  idle: "Esta máquina está detenida. Abre su panel para revisar la causa.",
  wait: "La fabricación está en curso. Encontrarás el equipo terminado en el inventario.",
  copper: "La siguiente entrega incluye cobre. Busca un depósito y selecciona cobre en la fundidora.",
} as const;
export type Line = keyof typeof lines;
