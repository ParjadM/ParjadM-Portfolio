import test from 'node:test'
import assert from 'node:assert/strict'
import { matchFaq } from '../src/ai/faq.js'

test('FAQ replies follow the requested locale, including Canadian French', () => {
  const french = matchFaq('Comment puis-je contacter Parjad ?', 'fr')
  assert.match(french, /\/fr\/contact/)
  assert.equal(matchFaq('Bonjour, comment joindre Parjad, s’il vous plaît ?', 'fr-CA'), french)
  assert.equal(matchFaq('How can I contact Parjad?', 'fr-CA'), french)
  assert.match(matchFaq('Who is Parjad?'), /Parjad Minooei/)
  assert.match(matchFaq('Qui est Parjad ?', 'fr-CA'), /Parjad Minooei/)
  assert.equal(matchFaq('ÉTUDES', 'fr'), matchFaq('etudes', 'fr-CA'))
  assert.ok(matchFaq('Études', 'fr'))
  assert.equal(matchFaq('Résumé', 'fr'), null)
  assert.match(matchFaq('CV', 'fr'), /\/fr\/contact/)
  assert.match(matchFaq('Résumé', 'en'), /\/contact/)
})

test('FAQ answers use the specific site feature in the question', () => {
  assert.match(matchFaq('GitHub stats'), /\/stats/)
  assert.match(matchFaq('ParjadOS'), /\/os/)
  assert.match(matchFaq('Who are you?'), /assistant/i)
  const report = matchFaq('Complexity analyzer')
  assert.match(report, /\/stats/)
  assert.doesNotMatch(report, /paste|submit your code/i)
})

test('a word or a topic inside a detailed request does not trigger a generic FAQ', () => {
  for (const question of [
    'OpenCV',
    'Shire',
    'How does the contact form handle errors?',
    'What experience does Parjad have with Kubernetes?',
    'Can you compare the two projects that use Phaser?',
    'Comment le formulaire de contact traite-t-il mes données ?',
    'Quelles compétences Parjad a-t-il utilisées pour Camera FX ?',
  ]) {
    assert.equal(matchFaq(question), null, question)
  }
})
