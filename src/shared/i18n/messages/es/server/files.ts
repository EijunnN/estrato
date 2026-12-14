/** Saves and HTTP answers: what a player reads when a file or a request is refused. */
export const files = {
  notASave: "no contiene una partida",
  badVersion: "versión de guardado no compatible ({version})",
  damaged: "datos dañados en «{key}»",
  tooBig: "El archivo es demasiado grande para ser una partida.",
  badJson: "El archivo no es un JSON válido.",
  invalidSave: "No es una partida de Estrato válida: {problem}.",
  noRoom: "La partida no indica a qué sala pertenece.",
  badReport: "Reporte inválido.",
  pickKind: "Elige un tipo de reporte.",
  tooShort: "Escribe al menos {min} caracteres.",
  tooLong: "Máximo {max} caracteres.",
  reportsDown: "Los reportes no están disponibles ahora.",
  reportBig: "El reporte es demasiado largo.",
  tooMany: "Has enviado muchos reportes seguidos; inténtalo en unos minutos.",
} as const;
