# Concepts for critique: Homepage, Projects and About (5 December 2026)

Prepared by Claude for independent critique by ChatGPT, at Zafran's request. Everything here is a **sketch**: built with the site's real typeface (Instrument Sans, including its condensed width), its five colours, real project data and the images that exist today. Nothing on the website has been changed. The live site snapshot is at https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/README.md

## Ground rules from Zafran

- Refine the existing site; do not rebuild. Keep architecture, routing, /admin and the visual editor, the flipbook, the live clock, the type and colour system.
- Contemporary editorial with restrained experimentalism (about 70% restrained, 20% expressive, 10% unexpected). No new fonts or colours. Colours: off-white #EEF1ED, olive #484527, sage #A3B18A, light sage #CDD5BE, terracotta #9A3F24.
- Each page gets its own level of expression: Home expressive, Projects curated and image-led, About quiet and personal.
- Navigation: About, Projects, Publications, CV, Contact.
- No invented content. Where images or copy do not exist, the sketch says so.

## Facts that constrain the design

- Seven projects are published. Images exist for four (Cancel Me, Not! has eleven; FC Yeah!, Beyond Binary and AF-Binary have one cover each). Evoke, BERSIH Malaysia and We Matter Too have no images yet. Two further projects (probably the Vans creative strategy manual and the H&M marketing report) are planned but have no page or material yet.
- Any index must therefore look intentional when a project has no image.

---

## 1. Homepage: three concepts

The clock is live in all three (it ticks in the real sketches).

### Homepage A: Contemporary editorial

![Homepage A: Contemporary editorial, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-a-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-a-mobile.png" width="320" alt="Homepage A: Contemporary editorial, mobile 390">

- **Idea:** the statement leads; emphasis comes from switching "cultural conversations" into the condensed display face (no highlighter). The clock sits in a ruled side column, stacked, as a marginal note. Selected work is one featured project plus a short list.
- **Strengths:** clearest statement of who he is; calm; the emphasis treatment is typographic and specific to this type family.
- **Weaknesses:** the clock is prominent but no longer the signature; closest to a conventional editorial homepage.

### Homepage B: Signature clock (Zafran's preferred concept)

![Homepage B: Signature clock (Zafran's preferred concept), desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-b-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-b-mobile.png" width="320" alt="Homepage B: Signature clock (Zafran's preferred concept), mobile 390">

![Homepage B, project preview on hover or keyboard focus](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-b-desktop-preview.png)

- **Idea:** the clock is the hero type across the width (seconds in sage). The statement starts exactly where the seconds start, so clock and intro read as one lock-up: clock, statement, name. Emphasis is a terracotta underline. The project list shows each cover in a fixed slot on hover or keyboard focus; on phones every row has its own thumbnail, so nothing depends on hover.
- **Strengths:** the most recognisable; reuses the existing list (least rebuilding); works with uneven imagery because the list is typographic.
- **Weaknesses:** the hero relies on one element; the statement is smaller than in A.

### Homepage C: Work-led introduction

![Homepage C: Work-led introduction, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-c-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/home-c-mobile.png" width="320" alt="Homepage C: Work-led introduction, mobile 390">

- **Idea:** a large image of the Cancel Me, Not! booklet shares the first screen with the clock and statement; a strip of three covers follows. On phones the strip scrolls sideways.
- **Strengths:** the work is seen immediately.
- **Weaknesses:** depends on one project's imagery; three projects cannot appear as images at all; the clock and the image compete.

**Claude's recommendation:** B, borrowing A's featured-project idea only if the list alone feels thin.

---

## 2. Projects page: three concepts

The four categories and their counts are kept in all three.

### Projects A: Editorial archive

![Projects A: Editorial archive, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-a-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-a-mobile.png" width="320" alt="Projects A: Editorial archive, mobile 390">

![Projects A, preview on hover or focus](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-a-desktop-preview.png)

- **Idea:** one project "in focus" with its cover, then a contents table (year, project, category, role). A cover preview appears for rows that have one.
- **Strengths:** handles missing images gracefully; fastest to scan for a recruiter; shortest on mobile.
- **Weaknesses:** least image-led; repeats the homepage list idea.

### Projects B: Asymmetric visual collection

![Projects B: Asymmetric visual collection, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-b-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-b-mobile.png" width="320" alt="Projects B: Asymmetric visual collection, mobile 390">

- **Idea:** images at varied sizes on the 12-column grid with deliberate offsets; projects without images become ruled text entries with their summary.
- **Strengths:** most expressive; real variety of proportion.
- **Weaknesses:** with only four projects illustrated the asymmetry reads as uneven rather than intended; order of reading is less clear; needs the most care on mobile.

### Projects C: Curated selection

![Projects C: Curated selection, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-c-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/projects-c-mobile.png" width="320" alt="Projects C: Curated selection, mobile 390">

- **Idea:** a featured panel for Cancel Me, Not! (the only use of a full olive block, so colour means "featured"), then "The collection": alternating image-and-text rows with summary, category, year and role. Projects without images are ruled text rows. On phones each row is a compact thumbnail-and-text line.
- **Strengths:** clear featured versus supporting hierarchy; always shows role and year; degrades well as images arrive; replaces the seven identical colour bands.
- **Weaknesses:** the alternating rows need tightening (too much air between them in this sketch); the featured choice needs Zafran's agreement.

**Claude's recommendation:** C, using A's contents-table rows for projects that have no image yet.

---

## 3. About page: three concepts

Text marked "Draft copy for review" is a proposal assembled only from facts Zafran has stated (his CV and his own description of his interests). It is not final and nothing is invented.

### About A: Restrained editorial profile

![About A: Restrained editorial profile, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-a-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-a-mobile.png" width="320" alt="About A: Restrained editorial profile, mobile 390">

- **Idea:** one large opening sentence, a single reading column, four small margin facts, three background lines and a link to the CV. No numbered sections, no portrait required.
- **Strengths:** the quietest and most readable; cannot be mistaken for a CV; works without a photograph.
- **Weaknesses:** relies entirely on the quality of the writing.

### About B: Personal visual narrative

![About B: Personal visual narrative, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-b-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-b-mobile.png" width="320" alt="About B: Personal visual narrative, mobile 390">

- **Idea:** portrait and opening sentence, then a three-place route (Kuala Lumpur, Sheffield, Harrogate) in the condensed face, then four pieces of work that show how he thinks.
- **Strengths:** the route is personal and true to his story; shows evidence from the work.
- **Weaknesses:** two of the four work images do not exist yet; risks becoming a second Projects page; the current portrait is informal.

### About C: Structured creative profile

![About C: Structured creative profile, desktop 1440](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-c-desktop.png)

<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/about-c-mobile.png" width="320" alt="About C: Structured creative profile, mobile 390">

- **Idea:** the title and opening sentence stay fixed on the left while labelled sections (Interests, Approach, Background, Languages, Looking for) scroll on the right.
- **Strengths:** easy to navigate; easy to maintain in /admin.
- **Weaknesses:** closest to a CV in blocks, which is the problem the brief wants to leave behind.

**Claude's recommendation:** A, optionally with B's three-place route as its one expressive element.

### Proposed About copy (for Zafran to edit, not final)

Opening (existing, unchanged): "A Malaysian graduate in Harrogate with a First-Class Honours degree in Fashion Management and Communication, and a start in a luxury fashion house in Kuala Lumpur."

Draft paragraph, version 1 (interests first):
> I am interested in how fashion, culture, identity and people intersect, and in how research and storytelling can shape creative decisions. I started in fashion design in Kuala Lumpur, in the workshop of Alia Bastamam, before moving into communication. My final-year project, Cancel Me, Not!, began with interviews, focus groups and a survey before it became a booklet and a social campaign. I am looking for a junior role in marketing, communications, PR or content.

Draft paragraph, version 2 (journey first):
> I started in fashion design in Kuala Lumpur, in the workshop of Alia Bastamam, and moved into communication because I wanted to understand how fashion talks to people. At Sheffield Hallam that became research, editorial work and campaigns. I am interested in how fashion, culture and identity intersect, and I am looking for a junior role in marketing, communications, PR or content.

Version 2 contains one sentence of motivation ("because I wanted to understand how fashion talks to people") that Zafran has not stated; he should confirm or replace it.

---

## Questions for the critique

1. Homepage B: is the clock and statement lock-up a clear hierarchy? Is the terracotta underline a better emphasis than the condensed-type switch in A?
2. Projects: is C's featured panel plus collection the right structure for seven to nine projects with uneven imagery, or is A's archive stronger?
3. About: does A feel personal enough without a portrait? Is the three-place route worth adding?
4. Across the three pages, do the recommended concepts (Home B, Projects C, About A) feel like one portfolio with different levels of expression?
5. What still looks generic or templated?
