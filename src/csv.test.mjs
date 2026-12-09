import { test } from 'node:test'
import assert from 'node:assert/strict'
import { celdaCSV, filasCSV } from './csv.js'

test('neutraliza fórmulas que el cliente mete en su nombre', () => {
  for (const f of ['=HYPERLINK("https://evil.example","x")', '+SUM(1)', '-2+3+cmd|x', '@SUM(A1)', '\t=1'])
    assert.ok(celdaCSV(f).replace(/^"/, '').startsWith("'"), f)
})

test('deja intactos números, precios y teléfonos', () => {
  for (const v of ['+34 600 000 000', '-5', '12.50', 7, 'Ana', '—'])
    assert.equal(celdaCSV(v), String(v))
})

test('un ; o unas comillas no rompen columnas', () => {
  assert.equal(celdaCSV('Ana; "la jefa"'), '"Ana; ""la jefa"""')
  assert.equal(filasCSV([{ Nombre: '=1+1', Visitas: 3 }]), "Nombre;Visitas\n'=1+1;3")
})
