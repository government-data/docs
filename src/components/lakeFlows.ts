// The flows the lake tab draws (guide/lake/) with FlowDiagram: a read from
// Trino to RustFS, and a replica taking the lake. English and Spanish, with
// the names the platform and its Settings use.
import type { Flow, Lang } from "./flows";

const FLOWS: Record<"read" | "failover", Record<Lang, Flow>> = {
  read: {
    en: {
      caption:
        "A query reads a table: Trino speaks plain HTTP inside its own container group, the lake proxy adds the machine's certificate, the gate asks the core, RustFS checks the signature.",
      groups: [
        { id: "trino", label: "Trino machine", tone: "blue" },
        { id: "lake", label: "Lake machine", tone: "green" },
        { id: "core", label: "Master", tone: "purple" },
      ],
      perRow: 3,
      steps: [
        { label: "Trino asks", caption: "plain HTTP to 127.0.0.1:9000, the catalog or a data file", group: "trino" },
        { label: "Lake proxy", caption: "opens TLS to qd-lake:443 with the machine's certificate", group: "trino" },
        { label: "Gate", caption: "requires a certificate of the installation's CA", group: "lake" },
        { label: "Lake check", caption: "approved machine of a lake-reading role, serial in use (or in its grace); a pass kept 5 s", group: "core" },
        { label: "Gate passes it", caption: "to RustFS over TLS on the machine itself", group: "lake" },
        { label: "RustFS answers", caption: "after checking the request's S3 signature and its user's policy", group: "lake" },
      ],
    },
    es: {
      caption:
        "Una consulta lee una tabla: Trino habla HTTP sin cifrar dentro de su propio grupo de contenedores, el proxy del lago añade el certificado de la máquina, la puerta pregunta al core y RustFS revisa la firma.",
      groups: [
        { id: "trino", label: "Máquina de Trino", tone: "blue" },
        { id: "lake", label: "Máquina del lago", tone: "green" },
        { id: "core", label: "Master", tone: "purple" },
      ],
      perRow: 3,
      steps: [
        { label: "Trino pide", caption: "HTTP sin cifrar a 127.0.0.1:9000, el catálogo o un archivo de datos", group: "trino" },
        { label: "Proxy del lago", caption: "abre TLS hacia qd-lake:443 con el certificado de la máquina", group: "trino" },
        { label: "Puerta", caption: "exige un certificado de la CA de la instalación", group: "lake" },
        { label: "Revisión del lago", caption: "máquina aprobada de un rol que lee el lago, serial en uso (o en su gracia); el sí se guarda 5 s", group: "core" },
        { label: "La puerta la deja pasar", caption: "a RustFS por TLS en la misma máquina", group: "lake" },
        { label: "RustFS responde", caption: "tras revisar la firma S3 de la petición y la política de su usuario", group: "lake" },
      ],
    },
  },
  failover: {
    en: {
      caption:
        "The machine holding the lake fails: the replica, up to date and with the master's vote, takes the lake. Nobody acts; about a minute end to end.",
      groups: [
        { id: "drbd", label: "DRBD", tone: "orange" },
        { id: "replica", label: "Replica, drbd-reactor's promoter", tone: "green" },
        { id: "core", label: "Core and every machine", tone: "purple" },
      ],
      perRow: 4,
      steps: [
        { label: "lake-1 is lost", caption: "or cut off: alone it has 1 vote of 3, so its writes fail", group: "drbd" },
        { label: "Majority elsewhere", caption: "lake-2, up to date, and the master: 2 of 3", group: "drbd" },
        { label: "Promote", caption: "lake-2 becomes DRBD's primary", group: "replica" },
        { label: "Mount", caption: "the lake's file system at /var/lib/qd-lake/drives/1", group: "replica" },
        { label: "Start RustFS", caption: "its container restarted on that disk, waited until healthy", group: "replica" },
        { label: "Take the address", caption: "the lake's own address, if one is set", group: "replica" },
        { label: "qd-lake follows", caption: "lake-2 reports it holds the lake; within a minute every machine resolves qd-lake to it", group: "core" },
      ],
    },
    es: {
      caption:
        "La máquina que tiene el lago falla: la réplica, al día y con el voto del master, toma el lago. Nadie interviene; cerca de un minuto de principio a fin.",
      groups: [
        { id: "drbd", label: "DRBD", tone: "orange" },
        { id: "replica", label: "Réplica, promotor de drbd-reactor", tone: "green" },
        { id: "core", label: "Core y todas las máquinas", tone: "purple" },
      ],
      perRow: 4,
      steps: [
        { label: "Se pierde lake-1", caption: "o queda aislada: sola tiene 1 voto de 3, y sus escrituras fallan", group: "drbd" },
        { label: "Mayoría en otro lado", caption: "lake-2, al día, y el master: 2 de 3", group: "drbd" },
        { label: "Promover", caption: "lake-2 pasa a ser el primario de DRBD", group: "replica" },
        { label: "Montar", caption: "el sistema de archivos del lago en /var/lib/qd-lake/drives/1", group: "replica" },
        { label: "Arrancar RustFS", caption: "su contenedor se reinicia sobre ese disco y se espera a que esté sano", group: "replica" },
        { label: "Tomar la dirección", caption: "la dirección propia del lago, si hay una", group: "replica" },
        { label: "qd-lake la sigue", caption: "lake-2 informa que tiene el lago; en un minuto todas las máquinas resuelven qd-lake hacia ella", group: "core" },
      ],
    },
  },
};

/** The lake tab's flow `name` in `lang`. */
export function lakeFlow(name: keyof typeof FLOWS, lang: Lang): Flow {
  return FLOWS[name][lang];
}
