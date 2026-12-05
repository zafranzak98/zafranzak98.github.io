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

---

## 4. Proposed design system (applies to every page)

Nothing new is added: no fonts, colours or libraries. The system is a set of rules for using what the site already has.

**Typography: one family, two widths, three treatments**
- Display: Instrument Sans condensed (75% width), bold, capitals. Used for the clock, page titles and project titles only.
- Statement: regular width, medium weight, sentence case, large (the homepage and About openings). This replaces the highlighted phrase; emphasis is a terracotta underline.
- Label: 13 to 14 px, semibold, terracotta, sentence case. Used for section labels, figure numbers and the active state.
- Body: 18 px, line height 1.45, one reading column of about 60 to 70 characters. Meta lines 14 px.
- The clock is the largest type on the site. No other page uses type at that size.

**Colour: each colour has one job**
- Off-white: the ground of every page.
- Olive: text, rules and the footer. A full olive block appears only for the featured project.
- Terracotta: the single accent (labels, hover and focus, emphasis, active category).
- Sage: quiet secondary marks only (the clock's seconds, separators). Never body text.
- Light sage: backing for images and for image slots that are not filled yet.
- Consequence: the seven coloured bands on the Projects page go. Colour stops decorating and starts meaning "featured" or "active".

**Layout**
- The existing 12-column grid, margins and gutter. Text starts on column 1, 5 or 6.
- A 2 px olive rule opens a section; 1 px rules separate rows.
- At most one deliberate grid break per page.
- Images at their natural proportions. Covers sit in a 3:4 slot without cropping.
- No empty frames: a project without an image is set as a text row.

**Navigation**
- Header unchanged: About, Projects, Publications, CV, Contact, with the current page underlined.
- The four project categories keep their existing index and counts.
- Inner pages may carry a thin running line (where you are, position in the set). Optional.

**Interactions: four, all lightweight**
1. Hover or keyboard focus turns a title terracotta.
2. A project's cover appears in a fixed slot on hover or focus; on touch screens each row has its own thumbnail.
3. The arrow on outside links moves slightly.
4. The flipbook page turn (existing).
No animation on page load or scroll. All motion stops when reduced motion is set.

**Level of expression by page**
Home (loudest: the clock) > Projects (featured panel and images) > Publications (the covers) > Contact > About (quietest: text).

## 5. Publications and Contact: is a redesign needed?

**Publications: no redesign.** The page already uses the shared title style and lets the cover carry it; the reader (flipbook, Read as text) stays exactly as built. Two small consistency changes only: the same label and meta styles as Projects, and covers on the light-sage backing.

![Publications on staging](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/publications-current-staging.png)

**Contact: one adjustment.** The page built on staging today sets Email, Instagram and LinkedIn as one fitted block of type. The idea is simple and has no decoration, but at its current size it rivals the homepage clock, which should be the largest type on the site. Recommendation: keep the idea and reduce the block to about seven columns.

![Contact on staging](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/contact-current-staging.png)

## 6. Cohesion: the recommended directions side by side

Homepage B beside Projects C:

![Homepage B and Projects C](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/cohesion-home-projects.png)

Homepage B beside About A:

![Homepage B and About A](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/concepts/cohesion-home-about.png)

What connects them: the same header, the condensed display face for titles, terracotta labels, olive rules, text starting on the same columns. What changes: the amount of display type and imagery, from the clock on Home down to plain text on About.

## Further questions for the critique

6. Is "each colour has one job" the right rule, given that it removes the coloured project bands?
7. Should Contact's type block be reduced so the clock stays the largest type on the site?
8. Is the order of expression (Home, Projects, Publications, Contact, About) right?

---

## 7. Research findings: About pages (added 5 December 2026)

Fourteen live About pages were loaded and read (text and structure; type sizes and spacing could not be measured). Most useful:

| Reference | What it does | What transfers |
|---|---|---|
| Frank Chimero (frankchimero.com/about) | About 200 words of first-person prose, then lists below as an appendix | Narrative first, one small "selected experience" list after it |
| Studio Frith (studiofrith.com/about) | About 240 words, one personal aside, portrait placed after the text | Length, one precise personal detail, portrait last |
| The Gentlewoman (thegentlewoman.co.uk/about) | One paragraph of about 95 words stating what it stands for; credits kept elsewhere | A short position statement; full history stays on the CV |
| Vestoj (vestoj.com/about) | Credentials as plain lines: name, then role in italic | "Role, organisation, year" lines without bullets |
| Robin Sloan (robinsloan.com/about) | Education and employers folded into sentences; small captioned portrait; dated sign-off | Background inside sentences; a "last updated, Harrogate" line |
| Marina Willer at Pentagram (pentagram.com/about/marina-willer) | Name and city as the only header; degree stated once in a sentence | Degree stated once, not in a block |
| Serpentine (serpentinegalleries.org/about) | History in a single sentence, then purpose | One sentence of origin (Kuala Lumpur to Sheffield), then what the work is for |
| Jessica Hische (jessicahische.is/anoversharer) | One paragraph then about ten headed lists | Counter-example: this is the "CV in blocks" pattern |
| Ian Durkin (iandurkin.com/about) | A photograph and contact links only | Restraint; but a graduate needs words, and the portrait needs alt text |

**Principles:** order is now, belief, origin, proof, contact; 150 to 300 words of prose; first person and plain; education and roles inside sentences, once; one personal detail instead of a personality section; let facts carry praise; a portrait helps if it is single, small and captioned, placed beside or after the text; one heading, one column, no bullets.

**Effect on the recommendation:** the research supports About A. Its "reading column plus margin facts" is the structure the researcher independently recommended. Three refinements follow: keep the prose to about 200 words; add a small captioned portrait in the margin column rather than leaving it out; drop the three-row background table in favour of sentences plus the margin lines.

---

## 8. Research findings: project indexes (added 5 December 2026)

Fifteen live sites were read as text and structure (layout, hover and mobile behaviour could not be seen). Several others did not load and are not counted.

| Reference | What it does | What transfers |
|---|---|---|
| Experimental Jetset (experimentaljetset.nl/archive) | One text list: date, title / partner, deliverable types; an Image / Text toggle | The index is complete as text; images are an optional layer |
| Frédéric Lord (fredericlord.com) | A table: number, name, industry, type, year | A scannable table a recruiter can read in seconds |
| Kellenberger-White (kellenberger-white.com) | Titles say deliverable and client ("Campaign for …") | A one-line descriptor under each project title |
| Studio Yukiko (y-u-k-i-k-o.com) | Entries with and without thumbnails in the same list | Projects without images can sit in the list without looking missing |
| AnOther Magazine (anothermag.com) | Only lead items get a standfirst; the rest are label and title | Hierarchy through the amount of text, not the size of the image box |
| Apartamento (apartamentomagazine.com) | Dateline and credits on every entry | Role and team credits as visible content |
| MoMu Antwerp (momu.be/en/exhibitions) | One 3:4 portrait frame throughout; detail reduces for older items | Confirms the 3:4 cover frame as a fashion convention |
| Alicia Dubuis (aliciadubuis.com) | Image count per project; mixed ratios allowed | Honest signals of depth instead of placeholders |
| The Pudding (pudding.cool) | Numbered stories; an "Our Faves" filter beside the categories | Optional "Selected" view beside the four categories |
| Martin Foucaut (martinfoucaut.com) | Filter links that go nowhere | Warning: never show a filter that does nothing |

**Principles:** the index must be complete as text (title, one-line descriptor, category, role, year); hierarchy through the amount of detail; one 3:4 frame where images exist, natural ratio where cropping would damage the work; four categories and nothing more; no empty filters; no placeholders.

**Effect on the recommendation.** The researcher independently recommended a contents-page index (close to Projects A), because three of seven projects have no images. That is a fair challenge to Projects C. Revised recommendation: **C's featured panel for Cancel Me, Not!, followed by a contents-style index where every project is complete as text and the image is an optional layer** (a cover preview on hover or focus, a thumbnail on phones). It keeps a clear featured-and-supporting hierarchy without depending on images that do not exist yet, and projects move up to an image-led treatment as their material arrives. Category labels stay plain text, not pill shapes, because boxed tags were rejected earlier as templated.

---

## 9. Research findings: homepage first impressions (added 5 December 2026)

Eighteen live sites were read as text and markup (not rendered, so type sizes, colour and motion were not seen). Awwwards, studio-feixen.com, theface.com and several JavaScript-only studio sites did not load and are not counted.

| Reference | What it does | What transfers |
|---|---|---|
| MoMu Antwerp (momu.be) | "Today at MoMu: open until 6:00 PM", a live sentence tied to the time | The clock can sit inside a sentence rather than act as a widget |
| Derek Sivers (sive.rs/now) | A dated, located "now" statement in prose | Time and place written in a human voice |
| Koto (koto.com) | City code beside each time; "--:--" before the script runs | Pair place and time in one face; never ship an empty fallback |
| Laurel Schwulst (laurelschwulst.com) | "Today is [date]", captured as "Today is ." when the script had not run | Warning: the clock needs meaningful static text without JavaScript |
| Paco Coursey (paco.me) | Emphasis by italics, not a highlight | A replacement for the highlighted phrase |
| Robin Sloan (robinsloan.com) | Publication after each work title; "last updated" date | Client or publication after each project title |
| Vestoj, 032c (vestoj.com, 032c.com) | Category label, then title, then context | Label, title and context on every project |
| Buffalo Zine (buffalozine.com) | Season code in the navigation ("AW'26") | Fashion season codes as datelines, only where a project genuinely has one |
| NTS Radio, ICA (nts.live, ica.art) | "Live now" and "Next"; Today / Next 7 days | A now-to-next transition from the clock into the work |
| OK-RM, Experimental Jetset | Near-empty pages, quiet counters | Restraint, but these omit navigation and context recruiters need |
| System Magazine (system-magazine.com) | Disables zoom in its viewport tag | Warning: never block zoom |

**Principles for Direction B:**
1. The clock reads as part of the introduction: same left edge, the introduction directly beneath, so the line continues into a sentence.
2. Place and time share one face (condensed), so they read as a dateline.
3. Static fallback text in the HTML ("Harrogate, North Yorkshire"), tabular figures so the seconds do not shift the layout, no per-second screen reader announcements, reduced motion respected. These already match how the clock is built; they become acceptance checks.
4. Replace the highlighted phrase with a change of typeface or terracotta as type colour (not a background). This is the refinement of B already in section 3, now with precedent.
5. Every project shows category, title and client or publication.
6. A now-to-next transition ("Selected work" following the clock) gives the homepage a reason to move from the moment to the work.

**Effect on the recommendation.** The research supports Direction B as approved and adds no new direction. The researcher's three sketches ("Dateline", "One Sentence", "Now / Next") are variations of B, not alternatives to it. The useful additions are principles 1, 4 and 6. Season codes are attractive but would be invented for most projects, so they are only used where a project has a real season (for example the Spring/Summer 2025 trend forecast).

---

## 10. Art direction reset (5 December 2026)

**Status:** the nine concepts in sections 1 to 9 are kept for reference only. None is approved and none is the foundation for what follows. Nothing is being implemented.

**Why they missed:** they were designed from rules (one grid, colour roles, one typeface family) rather than from a visual idea; the references were read as text, never seen rendered; images were treated as optional; "editorial" became newspaper furniture (labels, rules, datelines); and existing elements such as the clock were protected rather than questioned.

**Four directions to be developed as visual boards** (all four, independently, each across Home, Projects index, a project page, About, Publications, Contact and mobile):
1. Printed matter: the site composed like a publication.
2. The atelier: the work shown as made, physical things, with process beside outcome.
3. The campaign: the site recedes and each project's own identity leads.
4. Point of view: led by Zafran's voice on fashion and culture.

The existing palette, Instrument Sans, the 12-column grid and the clock are assets to test, not rules. A second free, open-source typeface is allowed.

### Asset audit (from the repository)

| Project | Images on the site | Quality |
|---|---|---|
| Cancel Me, Not! | 44-page booklet (high resolution, private flipbook), cover artwork, 3 spread mock-ups, 5 detail crops | Strongest material by far. Detail crops are small (330 to 470 px wide) and only suit small use; the booklet pages and cover are full quality |
| FC Yeah! | Logo artwork (mouth illustration) | High resolution, but one image for 32 campaign visuals |
| AF-Binary (About-Face Beauty) | Brand proposal cover art | High resolution, one image; no AR filter captures |
| Beyond Binary S/S25 | One cover, filename "test-image-cover" | Needs confirming as final |
| Evoke | None (43 images exist off-site) | Missing |
| BERSIH Malaysia | None | Missing |
| We Matter Too | None | Missing |
| About | One portrait | High resolution, casual |

**Key finding:** the work itself is loud and handmade: torn-paper collage, halftone portraits, red and orange inks, glitch type. The current site's calm olive and sage sits against it rather than with it. Each direction has to decide how the site relates to the energy of the work.

**Physical pieces that would need new photography (The atelier):** the printed booklet, postcards, the research file, any garments or samples. None of these is photographed as an object yet, apart from the three booklet mock-ups, which are digital renders.
