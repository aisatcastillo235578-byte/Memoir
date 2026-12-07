---
name: MEMOIR
description: A tactile college archive inside the student’s memory room.
colors:
  terracotta: "#E27657"
  archive-ink: "#25314B"
  editorial-ink: "#1F2E5C"
  warm-paper: "#F6EDE1"
  folder-paper: "#FCF6E7"
  paper-emphasis: "#F0653F"
  terracotta-ink: "#B44E35"
  frosted-blue: "#c6d9ff"
  glass-text: "#f4f7fc"
  glass-edge: "rgb(232 242 255 / 28%)"
  day-ink: "#1b304e"
  day-blue: "#315b9d"
  first-year: "#DDA640"
  second-year: "#86BCDB"
  third-year: "#23375F"
  fourth-year: "#EDE1C6"
  ojt: "#B84A38"
  about: "#A6B09A"
typography:
  welcome-script:
    fontFamily: "Italianno, cursive"
    fontSize: "96px"
    fontWeight: 400
    lineHeight: 0.83
  welcome-title:
    fontFamily: "Inria Serif, Georgia, serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1.12
  brand:
    fontFamily: "Inria Serif, Georgia, serif"
    fontSize: "20px"
    fontWeight: 700
    letterSpacing: ".08em"
  archive-display:
    fontFamily: "Archivo Black, sans-serif"
    fontSize: "clamp(18px,3.1cqw,46px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-.045em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(64px,8vw,112px)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-.075em"
  section-title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(32px,4vw,54px)"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-2.2px"
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.8
  emphasis:
    fontFamily: "Instrument Serif, serif"
    fontWeight: 400
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "10px"
    fontWeight: 800
    lineHeight: 1.6
    letterSpacing: "2px"
rounded:
  paper: "2px"
  draft: "4px"
  image: "6px"
  empty: "8px"
  project: "10px"
  control: "11px"
  nav-item: "12px"
  welcome-action: "16px"
  topbar: "22px"
  welcome-panel: "28px"
  archive-control: "40px"
  folder-action: "50px"
spacing:
  folder-copy: "15px 18px 12px"
  folder-action: "8px 11px"
  toolbar-action: "8px 16px"
  page-gutter: "clamp(24px,6vw,88px)"
  section: "64px 0 68px"
  section-mobile: "42px 0"
components:
  folder-primary:
    backgroundColor: "{colors.archive-ink}"
    textColor: "{colors.folder-paper}"
    rounded: "{rounded.folder-action}"
    padding: "{spacing.folder-action}"
  folder-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.archive-ink}"
    rounded: "{rounded.folder-action}"
    padding: "{spacing.folder-action}"
  archive-toolbar-action:
    backgroundColor: "transparent"
    textColor: "{colors.editorial-ink}"
    rounded: "{rounded.archive-control}"
    padding: "{spacing.toolbar-action}"
  folder-paper:
    backgroundColor: "{colors.folder-paper}"
    textColor: "{colors.archive-ink}"
    rounded: "{rounded.paper}"
    padding: "{spacing.folder-copy}"
  project-card:
    rounded: "{rounded.project}"
    textColor: "{colors.editorial-ink}"
  welcome-action:
    rounded: "{rounded.welcome-action}"
    textColor: "{colors.glass-text}"
---

# Design System: MEMOIR

## Overview

**Creative North Star: "The Student’s Memory Room"**

MEMOIR treats the college journey as a physical archive: folders are picked up, paper opens into chapters, and the reader moves through a personal collection. The paper and its contents lead; the room provides the cinematic, immersive, nostalgic setting. The user describes the component philosophy as “Tactile archive, restrained controls.”

Cool frosted controls frame the scene. Terracotta holds the archive, Warm Paper holds the longer record, and strong ink anchors both. Depth is structural: shadows, glass, and projected paper explain where things sit and how navigation connects them. Avoid generic AI-generated layouts and excessive visual effects, as confirmed in PRODUCT.md.

**Key Characteristics:**

- Physical folders and paper connect the scene to readable chapters.
- Warm archive materials coexist with cool, restrained scene controls.
- Bold sans-serif headings contrast with personal serif and script accents.
- Motion explains navigation and preserves a reliable reading path.

This is a record of the incumbent implementation, not a redesign or certification. Values come from the current cascade and components. Desktop (1440 × 900) and mobile (390 × 844) chapter rendering were inspected; the mobile welcome capture was taken during loading. The full entrance and every scene state were not visually audited in this pass.

## Colors

The palette contrasts warm physical materials with cool scene controls; the frontmatter preserves the exact source values and their separate roles.

### Primary

- **Terracotta:** the archive backdrop and its reader toolbar; also used for editorial emphasis. It is a material field, not a universal action color.
- **Archive Ink:** folder headings, copy, outlines, and solid folder actions.
- **Editorial Ink:** chapter headings, body structure, separators, and paper-page controls. Keep it distinct from Archive Ink.

### Secondary

- **Frosted Blue:** the night welcome title accent. Nearby blue variants remain in the scene controls; this is not a single replacement color for all blues.
- **Paper Emphasis:** the original bright accent, retained as a palette reference. **Terracotta Ink:** the existing darker terracotta variant used for italic paper headings and folder focus rings; it provides 4.44:1 against Warm Paper and 4.79:1 against Folder Paper. Large heading text needs at least 3:1.
- **Day Blue / Day Ink:** daytime control accents and foregrounds.

### Tertiary

The six folder colors identify First Year, Second Year, Third Year, Fourth Year, OJT, and About. Their values and route association originate in src/data/folders.js. Chapter accents and large numerals reuse that identity.

### Neutral

- **Warm Paper:** the editorial page field.
- **Folder Paper:** the projected folder sheet and page-morph surface.
- **Glass Text / Glass Edge:** readable foreground and translucent boundaries over the scene.

**The Material Boundary Rule.** Preserve the distinction between scene glass, the terracotta archive, and warm chapter paper. Day/night changes the scene and control treatments; current archive and editorial CSS retain their warm surfaces in both themes. Do not document a separate dark paper palette that the app does not implement.

## Typography

The welcome pairs Italianno script with bold Inria Serif. The MEMOIR wordmark also uses Inria Serif beside the shared monogram. Archive headlines use Archivo Black; chapter headings and body use Manrope; Instrument Serif supplies italic emphasis.

The root interface requests Inter followed by system sans-serif fallbacks. Inter is not imported by the current application; do not assume it is bundled. Manrope imports weights 400 and 700 through HomePage and 800 through ChapterPage.

### Hierarchy

- **Welcome:** the two distinct roles in frontmatter form one greeting. At mobile widths, the script becomes `clamp(60px,15vw,86px)` and the serif becomes `clamp(25px,6.9vw,42px)`; the narrowest override sets the serif to 24px. The desktop panel has a scale of .82; mobile uses scale 1. Readiness text is 12px before scaling.
- **Archive display:** container-relative sizing lets the archive adapt inside the projected monitor. Its oversized background word is 19.2cqw.
- **Headline / section title:** tight tracking, strong weight, and large chapter numbers establish the editorial hierarchy. On mobile the chapter headline is 64px and section titles are 36px.
- **Body:** the general paper role is in frontmatter; long notes use 1.95 line height. Reading content is limited to a 730px column, with a 590px introductory measure.
- **Emphasis:** use the existing italic serif within selected titles, rather than turning all headings into script.
- **Label:** compact uppercase archive labels provide chapter and section indexing. Mobile paper labels and draft markers use an 11px floor; footer and disclosure text use 12–13px. Keep decorative monitor captions separate from meaningful reading status.

**The Role Separation Rule.** Keep the personal welcome, heavy archive display, readable chapter typography, and serif emphasis distinct. Preserve the MEMOIR wordmark and monogram rather than replacing them with ordinary heading text.

## Layout

The scene occupies the viewport; the archive is a container-sized composition inside the monitor. Its heading, background word, projected folders, and captions share that spatial stage. Portrait archive adjustments use a container aspect-ratio threshold of 1.05, rather than only viewport width.

The global topbar is centered, limited to 1390px and 94% width, with a 20px desktop top offset. Chapter pages occupy a fixed outlet beginning 90px below the viewport top. The editorial content container is limited to 1320px with the responsive page gutter in frontmatter. A hero copy column sits beside a large chapter numeral; anchors, ruled sections, and previous/next controls organize the page below it.

Project galleries use two equal columns with 28px horizontal and 36px vertical gaps. Paper relies on spacious sections and fine dividers rather than a dashboard grid. There is no single universal spacing scale; frontmatter records recurring observed roles without inventing one.

- **1200px / 1100px:** navigation compacts; the reading toggle is hidden at the existing intermediate breakpoint.
- **760px:** the topbar compacts, navigation becomes a Menu disclosure with a Reading mode / 3D view action, and reader controls adapt. Mobile navigation and reader actions have a 44px minimum height. Opening the mobile monitor defaults to an expanded portrait archive; Back to monitor and Escape return it to the physical screen.
- **680px:** editorial hero and gallery become single-column; the numeral becomes a faint background mark; chapter navigation wraps with a centered Home action.
- **380px / 360px:** further gutter, brand, and control reductions preserve the narrow layout.
- **540px viewport height:** welcome and reader spacing compress for short screens.

Do not normalize these breakpoints into an invented framework scale. Preserve the current cascade: base → glass → themes → monitor → branding, with archive styles imported by their feature components.

## Elevation & Depth

Depth explains the physical relationship among room, monitor, folder, and page. The shared glass material uses a cool translucent gradient, a pale edge, blur with saturation, and a diffuse outer shadow with an inset highlight. Welcome glass has its own stronger shadow and 20px blur; shared scene glass uses 22px blur. The denser light reader uses 28px blur. Exact shadow and material values live in the sidecar and source styles.

Projected monitor readers remove their outer shadow and use a 3px radius to sit on the physical screen. Warm editorial pages are predominantly flat, separated by ink rules. Project cards use borders rather than floating shadows.

**The Structural Depth Rule.** Use depth to explain layers and state. Preserve the existing plain-material fallbacks when backdrop filtering is unsupported or reduced transparency is requested. Do not add ornamental glows or floating cards to the paper reading surface.

## Shapes

Folder paper has nearly square corners, while actions use pill outlines. Glass controls and panels are softly rounded, with the largest corner on the welcome panel. Project cards, images, draft badges, and empty archive entries use smaller radii. Radius roles are local to these materials; do not impose one global card radius.

The archive’s distinguishing geometry is the projected paper and physical folder, not a generic rectangle repeated across every section. Keep the shared MEMOIR vector mark intact.

In portrait archives, six live 3D folders form two columns and three rows. The heading, crane rail, folders, and JOURNEY word occupy separate vertical regions. Compact physical-monitor views use a smaller heading and folder arrangement. Expanded mobile view uses the same mounted scene, with the room retained behind it.

## Components

### Welcome and scene controls

The greeting sits in a frosted panel with a centered Get Started action (minimum 220px wide and 53px tall on desktop). Loading progress and readiness text share the panel. The action is disabled while loading. Hover changes the glass gradient and border; pressed state adds an inset shadow. Theme-specific foregrounds and gradients are intentional.

The welcome uses Get Started as its entry action. The author explicitly removed the Browse chapters shortcut; retain the cinematic entry and viewing controls elsewhere.

### Global navigation and theme toggle

Navigation uses compact rounded buttons with a translucent selected background and an inset outline. The active destination exposes `aria-current`. The mobile menu is a frosted disclosure with `aria-expanded`. Day/night control text names the destination theme. Preserve native keyboard interaction and visible focus outlines.

### Folder actions and paper

Folder copy rests on Folder Paper with compact typography and pill actions. The primary action is solid Archive Ink; the companion action is outlined. Both lift 2px on hover. Focus uses a Terracotta Ink outline with a 3px offset. The archive also exposes keyboard-accessible destination buttons that move into view on focus.

### Paper toolbar and chapter navigation

Paper toolbar actions are thin outlined pills, with a 42px minimum height and a subtle ink wash on hover. Chapter navigation uses previous/next labels and a centered Home action; its buttons retain a 44px minimum height. Paper links and buttons use the editorial focus outline with a 5px offset.

### Projects, technology tags, and draft entries

Project cards use thin ink borders and modest corners; image captions and body copy remain subordinate to the title. Technology tags are small outlined pills. Empty entries use a chapter-colored left edge, clear draft labeling, and actual draft copy. These are content containers, not invented testimonials or achievement cards. No new form or input system is established by this document; search-related CSS alone is not evidence of a current public form.

Draft chapters disclose their status beside the introduction. About presents confirmed course/school details and identifies the unfinished personal introduction. Contact uses full-width, ruled email and profile links from author-approved data; it does not inherit academic Projects/Reflection sections. A missing contact collection renders an explicit unavailable state.

WebGL interruption switches to the reading path and exposes Retry 3D. Retrying replaces the failed renderer and retains the current chapter route.

### Navigation motion

The folder queue returns the previous folder, picks and opens the next, then connects projected paper to the editorial outlet. Its GSAP easing is `power2.inOut`, with duration reduced to zero for reduced-motion users. Monitor entry keeps the live DOM surface on the physical screen while one GSAP playhead moves camera position, aim, and lens; exiting restores the room framing. The screen-edge hover glint uses .2s and clears when the monitor interaction begins. Folder actions use .18s. Motion values are recorded in the sidecar, not as an invented global duration scale. Preserve cancellation, history synchronization, Escape/full-view behavior, and focus handling during any visual refinement.

## Do's and Don'ts

### Do:

- Do preserve the physical connection between folders, paper, and chapter navigation.
- Do keep scene glass, the terracotta archive, and warm paper visually distinct.
- Do retain the MEMOIR mark, welcome wording, typography roles, and folder identities.
- Do preserve keyboard access, visible focus, reduced-motion behavior, and responsive reading controls.
- Do verify the rendered cascade at desktop and mobile sizes before changing documented values.

### Don't:

- Don't replace the archive with generic cards or add excessive visual effects.
- Don't apply the cool night-scene palette to paper pages without an approved design change.
- Don't invent achievements, experiences, dates, or academic content to fill the archive.
- Don't silently reorder stylesheets or flatten distinct materials into a single token.
- Don't change the design direction or core functionality without the author's confirmation.
