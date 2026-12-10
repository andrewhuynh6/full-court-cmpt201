# CMPT201 Lab — a game-style study app for SFU CMPT 201

A basketball-themed study app for CMPT 201 (Systems Programming). Lessons follow the course slides, one lesson per slide deck.

## How it works
- **Learn**: 7 topics, 20 lessons, each in short steps with a quick check and a rotatable 3D diagram (with a 2D toggle). Every practice and quiz question is written only from what its lesson teaches. A lesson quiz counts at 80%, and finishing every lesson of a topic earns a Bronze Pack.
- **Playoffs**: each round is an exam on one topic. It unlocks after you finish the topic's lessons and pass the previous round. Passing every round unlocks the **Championship**, a timed written final (15 short + 5 long answers) that you self-grade against model answers. It passes at 70%; the Diamond pack needs 80%.
- **Daily drills**: quick side tasks that each earn a 5-card pack; harder drills earn better packs. The Diamond one, **Clutch drill**, unlocks after all 7 playoff rounds: 10 hard questions, 6 minutes, 9 to pass, one try a day, answers shown only at the end.
- **Cards**: collect NBA players in 8 tiers, build a team, and see which players are still locked.
- **Review**: questions you miss are remembered and re-asked.
- **Visualize 3D**: a sandbox where you build a program one call at a time and watch it run in 3D (drag to rotate, scroll or pinch to zoom). Five scenes: sockets and network (TCP handshake, accept queue, blocking, thread per client), threads and mutex (lost updates, deadlock, static checks, 300-schedule trials), file I/O (fd table, shared offsets, dirty bytes, holes), IPC (pipes and EOF, shared memory, semaphores) and security (hash, signature, encryption, tampering, replay). Each has presets, error hints and a copyable C skeleton. Sockets and Threads also have a **Type code** tab: write C-like code (`// server`, `// client 1`, `void *worker(...)`, `pthread_mutex_lock(&m)`...), press Run, and watch it execute line by line (not a real compiler). The camera is a fixed isometric view (drag to rotate in 45° steps) with view buttons (Overview, Top, Front, Side, plus one per object), an optional auto camera that follows the action, and a sequence diagram showing who talks to whom. Uses three.js from a CDN.

Static HTML, CSS and JavaScript; no build step (the 3D diagrams and 3D tab load three.js from cdnjs, so they need internet). Open `index.html` or serve the folder.
