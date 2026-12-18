// Upgrade known catalogue copy on public reads. Subsequent CMS edits take precedence.
const revisions = [
  {
    "title": "Algorithm Memorizer",
    "previous": [
      "Practice typing classic Python algorithms from memory. Easy/Hard modes, timed attempts, personal bests, and client-side Pyodide test validation in a Web Worker sandbox."
    ],
    "en": "Write a Python algorithm against the clock. Start with the on-screen outline, then repeat the exercise from memory. A browser worker runs the test cases and the app records each attempt.",
    "fr": "Écrivez un algorithme Python en vous chronométrant. Suivez d’abord le modèle à l’écran, puis reprenez l’exercice de mémoire. Le navigateur exécute les tests en arrière-plan et l’application consigne chaque essai."
  },
  {
    "title": "Camera FX",
    "previous": [
      "Point your webcam at yourself and paint the frame with motion-tracked neon effects — aurora trails, constellations, prism ghosts, and ember ash. Everything runs locally in the browser.",
      "Dual-hand gesture tracking with neon finger lighting across both hands — plus aurora, constellation, prism, and ember webcam effects. Everything runs locally in the browser."
    ],
    "en": "Use your webcam to draw light along your fingers or follow movement with particles. Try a pinch, adjust the effect and save a still frame. The browser processes the video on your device.",
    "fr": "Utilisez votre caméra pour tracer des lignes lumineuses le long de vos doigts ou suivre vos mouvements avec des particules. Pincez les doigts, ajustez l’effet et enregistrez une image. Le navigateur traite la vidéo sur votre appareil."
  },
  {
    "title": "QA Engineering Lab",
    "previous": [
      "IT quality assurance engineering showcase: risk-based test strategy, test pyramid, CI quality gates, Playwright critical-path E2E, and API contract tests — runnable evidence, not just a write-up.",
      "How I test this portfolio like a product — my risk map, test pyramid, CI gates, Playwright E2E, and API contract tests, with commands you can run locally."
    ],
    "en": "Trace a portfolio risk to the test that covers it. See how API contract checks cover pagination, Playwright exercises navigation and Lighthouse reports on page performance. Run the same suites from the repository.",
    "fr": "Reliez un risque du portfolio au test qui le couvre. Les tests de contrat vérifient la pagination de l’API, Playwright parcourt le site et Lighthouse évalue les performances. Les commandes du dépôt permettent de relancer ces vérifications."
  },
  {
    "title": "CodeQuest",
    "previous": [
      "A game to test your JavaScript knowledge."
    ],
    "en": "Follow a trail through five JavaScript challenges. In the first level, complete the body of greet() so it returns the requested string, then submit your answer before the timer runs out.",
    "fr": "Suivez un sentier ponctué de cinq défis JavaScript. Au premier niveau, complétez la fonction greet() pour qu’elle renvoie la chaîne demandée, puis envoyez votre réponse avant la fin du compte à rebours."
  },
  {
    "title": "Binary 1010 Generator",
    "previous": [
      "1 True & 0 False generator."
    ],
    "en": "Generate binary placeholder text from a poem. Choose words, sentences or paragraphs, set the amount, then copy the output. The source includes the ASP.NET application and its text-to-binary converter.",
    "fr": "Générez du texte de remplissage en binaire à partir d’un poème. Choisissez des mots, des phrases ou des paragraphes, réglez la quantité et copiez le résultat. Le dépôt contient l’application ASP.NET et son convertisseur de texte en binaire."
  },
  {
    "title": "SpaceShooter",
    "previous": [
      "SpaceShooter Game Made Using Phaser.js",
      "SpaceShooter"
    ],
    "en": "Steer a ship through a scrolling arcade game built with Phaser. Use the arrows to move and the space bar to fire in bursts. Watch the heat gauge and collect shields as enemies close in.",
    "fr": "Pilotez un vaisseau dans ce jeu d’arcade à défilement réalisé avec Phaser. Utilisez les flèches pour vous déplacer et la barre d’espace pour tirer par rafales. Surveillez la jauge de chaleur et ramassez des boucliers."
  },
  {
    "title": "Log-Quantum Fractal Tree (LQFT) - Beta",
    "previous": [
      "A high-performance, scale-invariant data structure engine built in C and Python. Achieves sub-linear space growth via Merkle-DAG structural folding and deterministic O(1) search latency."
    ],
    "en": "A Python key-value map backed by a C extension. Use LQFTMap to save a snapshot, change the current map and read the earlier state. The repository includes a benchmark harness for comparing specific workloads.",
    "fr": "Une table clé-valeur Python qui s’appuie sur une extension C. Avec LQFTMap, prenez un instantané, modifiez la table, puis consultez son état antérieur. Le dépôt comprend un banc d’essai pour comparer des charges de travail précises."
  },
  {
    "title": "LQFT Benchmark",
    "previous": [
      "Interactive browser benchmark and LQFT demo app inspired by app.py workflows (CRUD, comparison, memory density, and complexity views)."
    ],
    "en": "Insert a key and inspect its value in a JavaScript map or tree. Run a comparison to see which rows use browser timings and how the model estimates memory per item.",
    "fr": "Insérez une clé et consultez sa valeur dans une table ou un arbre JavaScript. Lancez une comparaison pour distinguer les mesures du navigateur et les estimations de mémoire par élément."
  },
  {
    "title": "pure-python-ds",
    "previous": [
      "A strictly-typed, memory-optimized Data Structures and Algorithms library with 100% test coverage. Features O(log n) AVL Trees, Graph algorithms, and an automated CI/CD deployment pipeline to PyPI."
    ],
    "en": "Study data structures implemented in Python. Follow an insertion through the AVL tree’s rotations, or compare breadth-first and depth-first traversals on a graph. The documentation and tests accompany the implementations.",
    "fr": "Étudiez des structures de données écrites en Python. Suivez les rotations d’un arbre AVL lors d’une insertion ou comparez les parcours en largeur et en profondeur d’un graphe. Les implémentations sont accompagnées de documentation et de tests."
  },
  {
    "title": "ChronoForge: A Real-Time Skeletal Steampunk Clock",
    "previous": [
      "Experience the artistry of horology with this highly detailed, interactive steampunk mechanical clock built entirely with scalable vector graphics (SVG) and optimized JavaScript. It features synchronized rotating brass gears, a swinging pendulum, and a working escapement mechanism precisely aligned to your system time. This project showcases a seamless fusion of complex kinetic physics, sophisticated visual styling, and high-performance rendering."
    ],
    "en": "Explore the layers of a mechanical clock drawn in SVG. Move the pointer across the cabinet to see the gears behind the dial, then change the speed or switch on the synthesized ticking from the dashboard.",
    "fr": "Explorez les pièces superposées d’une horloge mécanique dessinée en SVG. Déplacez le pointeur sur le boîtier pour voir les engrenages derrière le cadran, puis changez la vitesse ou activez le tic-tac synthétisé au tableau de bord."
  }
]

const builtIns = {
  '/algorithm-memorizer': ['Algorithm Memorizer', ['Python', 'Pyodide']],
  '/projects/cameraFx': ['Camera FX', ['MediaPipe', 'Canvas']],
  '/projects/qaLab': ['QA Engineering Lab', ['Playwright', 'Vitest', 'Lighthouse']],
  '/projects/lqftBenchmark': ['LQFT Benchmark', ['JavaScript', 'Data structures']],
}

// Built-in projects also appear on the gallery when MongoDB is unavailable.
export function builtInProjectDetails(liveUrl, locale) {
  if (typeof liveUrl !== 'string' || !Object.hasOwn(builtIns, liveUrl)) return null
  const [title, tags] = builtIns[liveUrl]
  const copy = revisions.find(item => item.title === title)
  return { title, tags, liveUrl, description: locale === 'fr' ? copy.fr : copy.en }
}

export function publicProjectDetails(project) {
  const revision = revisions.find(item => item.title === project.title && item.previous.includes(project.description))
  const retiredDemo = /^https?:\/\/binary1010generator\.somee\.com\/?$/i.test(project.liveUrl)
  return {
    description: revision?.en ?? project.description ?? '',
    ...(revision && { descriptionFr: revision.fr }),
    liveUrl: retiredDemo ? '' : project.liveUrl || '',
  }
}
