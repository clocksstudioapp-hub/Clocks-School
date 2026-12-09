import { test } from 'node:test'
import assert from 'node:assert/strict'
import { escapeHtml, plantillaConfirmacion, plantillaMovida } from './_correo.js'

const malo = { nombre: '<a href="https://evil.example">pulsa</a>', servicio: '<img src=x onerror=alert(1)>', profesional: '"><script>', fecha: 'jueves', hora: '10:00', salonName: 'Clocks <b>', direccion: '<i>calle</i>' }

test('escapeHtml neutraliza marcado', () => {
  assert.equal(escapeHtml(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;')
  assert.equal(escapeHtml(null), '')
})

for (const [n, f] of [['confirmación', plantillaConfirmacion], ['movida', plantillaMovida]]) {
  test(`plantilla de ${n}: el HTML del usuario llega escapado`, () => {
    const html = f(malo)
    assert.doesNotMatch(html, /<a href|<img|<script|<b>|<i>/)
    assert.match(html, /Hola &lt;a href=/)
    assert.match(html, /10:00h/)
  })
}
