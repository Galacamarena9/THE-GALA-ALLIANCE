import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionFailed } from './form-submit.ts';

test('formularios · solo se vacían si la acción termina sin error', () => {
  // Éxito (o acción que no devuelve nada): se vacía como hasta ahora.
  assert.equal(actionFailed(undefined), false);
  assert.equal(actionFailed({ ok: true, message: 'Guardado' }), false);
  assert.equal(actionFailed({}), false);
  assert.equal(actionFailed({ fieldErrors: {} }), false);
  // Error general o de campo: lo escrito se queda.
  assert.equal(actionFailed({ error: 'No se ha podido guardar ahora.' }), true);
  assert.equal(actionFailed({ fieldErrors: { email: 'Email no válido' } }), true);
  assert.equal(actionFailed({ ok: false, error: 'x', fieldErrors: { a: 'b' } }), true);
});
