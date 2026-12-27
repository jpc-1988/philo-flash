import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signer, verifier } from '../lib/socrate/jeton'
import { nouvelleSeance4 } from '../lib/socrate4/dialogue'

process.env.SOCRATE_STATE_SECRET = 'secret-de-test'
const etat = nouvelleSeance4('u1', { id: 101, notion: 'n', texte: 't' })

test('jeton : aller-retour, autre élève, contenu modifié', () => {
  const j = signer(etat)
  assert.deepEqual(verifier(j, 'u1'), etat)
  assert.equal(verifier(j, 'u2'), null)
  const [, sig] = j.split('.')
  assert.equal(verifier(`${Buffer.from(JSON.stringify({ ...etat, nEleve: 0, fin: 'normale' })).toString('base64url')}.${sig}`, 'u1'), null)
  for (const x of [undefined, null, 3, '', 'a', 'a.b']) assert.equal(verifier(x, 'u1'), null)
})
