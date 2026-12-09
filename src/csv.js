// CSV para Excel (separador ';'). Los nombres los escribe el cliente: una celda
// que empiece por = + - @ (o tabulador/retorno) Excel la ejecuta como fórmula,
// así que se le antepone un apóstrofo. Números y teléfonos (+34 600…) se dejan.
export const celdaCSV = v => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s.,]+$/.test(s)) s = "'" + s
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const filasCSV = rows =>
  [Object.keys(rows[0]), ...rows.map(r => Object.values(r))].map(f => f.map(celdaCSV).join(';')).join('\n')
