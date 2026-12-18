// Only answer topic overviews locally. A keyword inside a follow-up or
// comparison is insufficient to tell what the visitor is asking.
const aliases = new Map([
  ['node js', 'node'],
  ['nodejs', 'node'],
  ['react js', 'react'],
  ['arbre de fenwick', 'fenwick tree'],
  ['structure de donnees persistante', 'persistent data structure'],
  ['banc d essai lqft', 'lqft benchmark'],
  ['entrevue simulee', 'mock interview'],
])

const projectPages = new Map([
  ['camera fx', '/projects/cameraFx'],
  ['qa engineering lab', '/projects/qaLab'],
  ['algorithm memorizer', '/algorithm-memorizer'],
])

export function topicAnswer(question, { topics, projects, pages }) {
  const name = question
    .replace(/^(?:what is|explain|tell me about|parle[z]? moi de|explique[z]?|qu est ce que|c est quoi) /, '')
    .replace(/^(?:the|a|an|le|la|l|un|une) /, '')
  const topic = aliases.get(name) || name
  if (Object.hasOwn(projects, topic)) return projects[topic]
  if (Object.hasOwn(topics, topic)) return topics[topic]
  return pages[projectPages.get(topic)] || null
}
