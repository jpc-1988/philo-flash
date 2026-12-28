import { test } from 'node:test'
import assert from 'node:assert/strict'
import dilemmes from '../data/dilemmes.json'
import anglais from '../data/dilemmes-en.json'
import { dilemmePour } from '../lib/getDilemmeduJour'
import { euros } from '../lib/offres'

test('données : identifiants uniques, traductions rattachées', () => {
  const ids = dilemmes.map(d => d.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(anglais.every(d => ids.includes(d.id)))
})

test('un élève voit tous les dilemmes une seule fois, notion la moins travaillée d’abord', () => {
  const faits: number[] = [], notions = new Set(dilemmes.map(d => d.notion))
  for (let i = 0; i < dilemmes.length; i++) {
    const d = dilemmePour('eleve-1', faits)!
    assert.equal(dilemmePour('eleve-1', faits)!.id, d.id) // stable au rechargement
    assert.ok(!faits.includes(d.id))
    faits.push(d.id)
    if (i === notions.size - 1) assert.equal(new Set(faits.map(id => dilemmes.find(x => x.id === id)!.notion)).size, notions.size)
  }
  assert.equal(dilemmePour('eleve-1', faits), null)
})

test('le nombre de dilemmes annoncé aux acheteurs est le vrai', async () => {
  const { NB_DILEMMES } = await import('../lib/offres')
  const { readFileSync } = await import('node:fs')
  assert.equal(JSON.parse(readFileSync('data/dilemmes.json', 'utf8')).length, NB_DILEMMES)
})

test('prix écrits à la française ou à l’anglaise', () => {
  assert.equal(euros(499), '4,99 €'); assert.equal(euros(2499, 'en'), '€24.99')
})
