---
trigger: always_on
description: Git branching and release policy — main must always match the latest release
---

# Git & Release Rules

- **`main` всегда должен содержать код последнего релиза.**
- Разработка ведётся в ветке `dev` (или feature-ветках, вливаемых в `dev`).
- При каждом релизе (создании тега и GitHub Release):
  1. Убедиться, что все тесты, линтер и сборка проходят на `dev`.
  2. Обновить `main` до релизного коммита (fast-forward / merge из `dev`) и запушить `main` в `origin`.
  3. Тег релиза (`vX.Y.Z`) и GitHub Release должны указывать на этот релизный коммит, присутствующий в `main`.
