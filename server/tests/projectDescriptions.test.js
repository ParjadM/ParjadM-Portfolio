import assert from 'node:assert/strict'
import test from 'node:test'
import { publicProjectDetails } from '../src/data/projectDescriptions.js'

test('public catalogue updates legacy copy in both languages and omits the retired demo', () => {
  const details = publicProjectDetails({
    title: 'Binary 1010 Generator',
    description: '1 True & 0 False generator.',
    liveUrl: 'http://binary1010generator.somee.com/',
  })
  assert.match(details.description, /placeholder text/)
  assert.match(details.descriptionFr, /texte de remplissage/)
  assert.equal(details.liveUrl, '')
})

test('a later CMS edit to the description or demo takes precedence', () => {
  const details = publicProjectDetails({
    title: 'Binary 1010 Generator',
    description: 'Revised by the owner.',
    liveUrl: '/tools/replacement',
  })
  assert.deepEqual(details, { description: 'Revised by the owner.', liveUrl: '/tools/replacement' })
})
