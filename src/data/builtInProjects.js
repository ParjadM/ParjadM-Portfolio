// These tools ship with the website and are available independently of the CMS.
const tools = [
  { key: 'algoMem', liveUrl: '/algorithm-memorizer' },
  { key: 'cameraFx', liveUrl: '/projects/cameraFx' },
  { key: 'qaLab', liveUrl: '/projects/qaLab' },
  { key: 'lqft', liveUrl: '/projects/lqftBenchmark' },
]

export function builtInProjects(t) {
  return tools.map(({ key, liveUrl }) => ({
    liveUrl,
    title: t(`explore.links.${key}.label`),
    description: t(`explore.links.${key}.desc`),
  }))
}

export function localizedProjects(projects, language) {
  return projects.map(project => ({
    ...project,
    description: language?.startsWith('fr') && project.descriptionFr ? project.descriptionFr : project.description,
  }))
}
