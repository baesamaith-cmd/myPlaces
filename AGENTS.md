# Repository Guidelines

## Project Structure & Module Organization

This is a static Singapore restaurant map. `index.html`, `style.css`, and `app.js` contain the interface and application flow. `shadcn-entry.js` mounts the shadcn/ui components in `components/ui/`; generated bundles are in `assets/`. Root-level utility modules handle OCR parsing, geography, transit, map links, user places, and cloud synchronization. Data lives in `data/`, tests in `tests/`, database migrations in `supabase/`, and the OneMap routing proxy in `route-service/`. Deployment configuration is in `.github/workflows/`; design notes are in `docs/`.

## Build, Test, and Development Commands

- `python3 -m http.server 8000` serves the project locally at `http://localhost:8000`.
- `npm ci && npm run build` installs dependencies and regenerates shadcn JavaScript and CSS in `assets/`; run it after changing shadcn components or styles and commit the resulting bundles.
- `npm test` runs the complete Node.js test suite using `node --test`.
- `node --test tests/parser.test.js` runs one test file.
- `node --check app.js` checks JavaScript syntax without running the app; substitute another JavaScript file as needed.

The latest site runs on Vercel and is deployed manually. GitHub Actions deploys the pinned 2026-05-21 commit to GitHub Pages; it does not build the latest shadcn bundles. The OneMap routing proxy runs separately on Vercel. See `README.md` for deployment and Supabase setup.

## Coding Style & Naming Conventions

Follow the surrounding JavaScript: ES modules, two-space indentation, semicolons, single-quoted strings, and camelCase functions and variables. Use descriptive kebab-case filenames for utility modules and corresponding `*.test.js` files. Keep browser orchestration in `app.js` and reusable logic in the existing focused modules. No formatter or linter is configured in `package.json`.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert/strict`. Add behavior-focused cases to the relevant `tests/*.test.js` file, with descriptive test names; run `npm test` before submitting. No coverage threshold is configured. For UI changes, also exercise the affected flow in a browser and check mobile layout when relevant.

## 사용자 관점

사용자 관점에서 이상하거나 불편하다고 생각될 만한 부분은 개선한다. 개발 관점에서 일반적이거나 효율적이라는 이유로 사용자의 관점을 무시하지 않는다.

UI 및 UX의 개선이 있을 경우 예상되는 모습을 이미지로 만들어서 사용자의 승인을 받고 진행한다.

- 페이지를 처음 열거나 새로고침할 때 로딩 전용 화면, 임시 버튼, 스타일이 적용되기 전의 화면이 잠깐 나타났다 사라지는 등 사용자를 혼란스럽게 하는 현상이 없는지 확인하고 개선한다.
- JavaScript와 스타일이 적용되는 순서를 고려해 화면을 구성한다. 로딩이 늦거나 실패할 때도 빈 화면 대신 현재 상태와 다음 행동을 이해할 수 있게 안내한다.
- UI를 변경할 때는 모바일과 데스크톱에서 최초 접속, 새로고침, 느린 네트워크 환경을 확인한다.

## Commit & Pull Request Guidelines

Recent commits use short, imperative, sentence-style subjects, such as `Add nearby food filter with selectable radius`. Keep each commit focused. Pull requests should explain the user-visible change, list verification performed, link related issues when available, and include screenshots for visual changes.

## Security & Configuration

Use `config.example.js` as a guide for local Supabase configuration. Browser configuration is public: use only the anon key, never a service-role key. Keep OneMap credentials in the routing proxy's server environment, not browser files. The current shared-place schema is intended for a shared list; review row-level security and data exposure before changing it. Avoid committing secrets or private user data.
