# Repository Guidelines

## Project Structure & Module Organization

This is a static Singapore restaurant map; there is no build step. `index.html`, `style.css`, and `app.js` contain the interface and application flow. Root-level utility modules handle OCR parsing (`parser.js`), geography, transit, map links, user places, and cloud synchronization. Seed data lives in `data/`, Node tests in `tests/`, and database schemas and migrations in `supabase/`. Deployment configuration is in `.github/workflows/`; design notes are in `docs/`.

## Build, Test, and Development Commands

- `python3 -m http.server 8000` serves the project locally at `http://localhost:8000`.
- `npm test` runs the complete Node.js test suite using `node --test`.
- `node --test tests/parser.test.js` runs one test file.
- `node --check app.js` checks JavaScript syntax without running the app; substitute another JavaScript file as needed.

GitHub Actions deploys the static site to GitHub Pages. See `README.md` for deployment and Supabase setup.

## Coding Style & Naming Conventions

Follow the surrounding JavaScript: ES modules, two-space indentation, semicolons, single-quoted strings, and camelCase functions and variables. Use descriptive kebab-case filenames for utility modules and corresponding `*.test.js` files. Keep browser orchestration in `app.js` and reusable logic in the existing focused modules. No formatter or linter is configured in `package.json`.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert/strict`. Add behavior-focused cases to the relevant `tests/*.test.js` file, with descriptive test names; run `npm test` before submitting. No coverage threshold is configured. For UI changes, also exercise the affected flow in a browser and check mobile layout when relevant.

## 사용자 관점

사용자 관점에서 이상하거나 불편하다고 생각될 만한 부분은 개선한다. 개발 관점에서 일반적이거나 효율적이라는 이유로 사용자의 관점을 무시하지 않는다.

## Commit & Pull Request Guidelines

Recent commits use short, imperative, sentence-style subjects, such as `Add nearby food filter with selectable radius`. Keep each commit focused. Pull requests should explain the user-visible change, list verification performed, link related issues when available, and include screenshots for visual changes.

## Security & Configuration

Use `config.example.js` as a guide for local Supabase configuration. Browser configuration is public: use only the anon key, never a service-role key. The current shared-place schema is intended for a shared list; review row-level security and data exposure before changing it. Avoid committing secrets or private user data.
