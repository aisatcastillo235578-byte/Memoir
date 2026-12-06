# MEMOIR

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary audience: academic assessors reviewing the author's college journey. A successful visit lets them understand the student's progression, experiences, projects, reflections, and on-the-job training through accessible chapter content.

## Product Purpose

MEMOIR is a personal, interactive 3D website documenting the author's college journey as an IT student at AISAT College–Dasmariñas. It presents that journey as an immersive, nostalgic archive while keeping the underlying material readable and easy to explore.

## Positioning

The existing experience connects a cinematic city-to-room entrance, a live monitor, and interactive folders to chapter pages. Preserve this mechanism and its personal character as the journey's content develops.

## Operating Context

- Visitors explore on desktop and mobile devices.
- The existing workflow moves from “Welcome to My College Journey.” into the 3D environment and folder archive, then into yearly chapters, OJT, About, and Contact. A Reflection route is also retained.
- Light and dark modes, reading controls, full view, keyboard navigation, reduced-motion behavior, and a Canvas/WebGL fallback support different viewing needs.
- The current application is a static React, Three.js, GSAP, and Vite site. It requires no backend, database, or API keys; see README.md for development and hosting details.

## Capabilities and Constraints

- Preserve existing 3D environments, interactive navigation, animations, seamless page transitions, and functionality unless explicitly requested otherwise.
- Ask for confirmation before major changes to the design direction or core functionality. Routine work within an explicitly authorized scope can proceed.
- Support responsive desktop and mobile use. Prioritize accessibility and performance alongside immersion.
- Maintain light and dark modes with a consistent identity.
- Keep the codebase modular, maintainable, and scalable.
- Preserve existing hash routes and local-storage keys. Keep stylesheet import order in src/App.jsx and centralized model URLs in src/config/assets.js; follow AGENTS.md for implementation constraints.
- Treat all chapter content as drafts. Never invent personal experiences, achievements, dates, academic information, project contributions, or outcomes.
- The author confirms IT at AISAT College–Dasmariñas. Course wording in application content and metadata uses Information Technology / IT.
- Draft mentions of Baseline, P.C.M. Cosmetic Products Trading, and internship activities are not independently confirmed personal facts. Verify them with the author before presenting them as final content.
- Personal details, dates, individual contributions, achievements, and project outcomes remain undecided until supplied or confirmed by the author.

## Brand Commitments

- Preserve the MEMOIR name and the welcome wording “Welcome to My College Journey.”
- Preserve the cinematic, immersive, and nostalgic experience.
- Avoid generic AI-generated layouts and excessive visual effects.
- Keep the existing identity during refinement; major directional changes require confirmation.

## Evidence on Hand

- src/data/chapters.js: current chapter summaries and draft prompts; these are content scaffolding, not verified biographical evidence.
- src/data/folders.js: archive destinations and preview content.
- src/assets/branding/memoir-mark.js and public/favicon.svg: existing MEMOIR identity assets.
- public/assets/models/: existing city and room GLB environments, with URLs centralized in src/config/assets.js.
- README.md, AGENTS.md, and tests/: implementation contracts and automated behavior checks. These do not establish academic achievements or personal project outcomes.
- Confirmed by the author during init: IT student at AISAT College–Dasmariñas; academic assessors are the primary audience.
- Approved public contacts: aisat.castillo235578@gmail.com and https://github.com/aisatcastillo235578-byte. Canonical application data lives in src/data/profile.js.

## Product Principles

1. Present an honest personal record: keep drafts identifiable and ground final claims in confirmed experiences.
2. Make academic progression understandable through clear, navigable chapters.
3. Preserve the immersive journey while keeping content accessible across devices and viewing preferences.
4. Balance cinematic interaction with performance, restraint, and reliable navigation.
5. Evolve the existing product through maintainable changes; confirm major shifts before implementing them.

## Accessibility & Inclusion

Prioritize accessibility and responsive use on desktop and mobile. Preserve existing keyboard controls, reduced-motion handling, reading/full-view controls, and scene fallback behavior. No specific conformance standard or additional audience-specific requirement has been established yet.
