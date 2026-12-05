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

---

## 11. Reference study and creative direction (5 December 2026)

Fourteen references were opened and studied as rendered pages at 1440 x 900 and at phone width (375 px), not read as text. Velvetyne currently redirects every page to a strike statement, so its fonts could not be reviewed. Some phone views were blocked by intro screens or pop-ups; this is noted where it matters.

### 11.1 What each reference does well, and why it works

**Bureau Borsche** (bureauborsche.com). A wall of edge-to-edge images in two columns, with labels in translucent grey tabs floating over them. On a project page, a hand flipping through the printed magazine sits beside a flat page detail. *Why it works:* the studio's own identity is almost absent, so twenty different clients still read as one body of work. *Lesson:* printed matter is shown being handled, not as a flat file. *Not for us:* the edge-to-edge crop cuts into covers, and it needs a very large archive of photography.

**Zak Group** (zak.group). On the homepage, one paragraph of plain sans text names the studio and underlines its clients as links. Below it, full-screen photographs of objects carry one sentence each, in a black box. The project index is a dense table beside an image grid; every object is photographed on the same grey studio surface. *Why it works:* one consistent way of photographing objects makes books, invitations and installations look like one practice. *Lesson:* a consistent image treatment unifies mixed work better than identical crops do.

**OK-RM** (ok-rm.co.uk). A black intro screen with one serif sentence, then a full-screen slideshow with tiny corner text and a counter. *Why it works:* the near-total silence gives the work authority. *Not for us:* the intro blocks the content (on a phone it stayed black), and the tiny text fails both accessibility and recruiters.

**Apartamento** (apartamentomagazine.com). Each issue is photographed as a physical object, spine included, on a flat field of colour. Products are photographed on tabletops. *Lesson:* the cover of a publication is the hero image, shown as an object. *Not for us:* shop furniture and pop-ups.

**MacGuffin** (macguffinmagazine.com). A single magazine sits off-centre on a grey surface with a real shadow, then hands leaf through it. The navigation is six small bold words, top left. *Why it works:* real light and real hands make print feel valuable. This is the closest reference to how Cancel Me, Not! deserves to be shown. *On a phone:* the object is cropped hard at the screen edge, which is less successful.

**AnOther** (anothermag.com). The headline in a high-contrast serif sits beside a landscape image on a 50/50 split. Behind that are ads and cookie walls. *Lesson:* a serif headline at about 40 px is enough authority; size is not needed.

**SSENSE Editorial** (ssense.com/en-gb/editorial). A sans headline in capitals sits directly above a serif standfirst at almost the same size, with a full-height portrait beside them. In the body, paragraphs are indented with no space between them, as in a book. *Why it works:* two voices at one size create tension without hierarchy tricks. *Lesson:* pairing type at equal size is more sophisticated than making it big.

**Eckhaus Latta** (eckhauslatta.com). A full-bleed close-up of material, and the same garment shown twice at two scales. *Lesson:* a detail crop beside the whole piece. *Not for us:* on a phone, pop-ups covered the page.

**Vestoj** (vestoj.com). A heavy black wordmark, default Times, centred text, archive engravings. *Why it works for them:* the rawness reads as intellectual confidence from an established journal. *Not for us:* on a graduate portfolio it would read as unfinished.

**The Pudding** (pudding.cool). Each story has its own flat colour mat behind a screenshot, under a hand-drawn wordmark. Stories open with one conversational sentence. *Lesson:* each piece can carry its own colour while the site stays consistent.

**Kellenberger-White** (kellenberger-white.com). The first screen is almost empty. Work is shown in situ (posters at bus stops, exhibitions) at natural ratios, in a loose, uneven grid. *Lesson:* work shown in the world is more convincing than a mock-up.

**HAS.WORKS** (has.works). A light, high-contrast display serif at 126 px with tracking of minus 5 per cent, used for four words only. Everything else is 12 px monospace. A small live clock sits top right with the studio hours. Hand-drawn doodles annotate the homepage. Services are rows with strips of thumbnails, and each row opens in place to show a project with credits and a carousel of mixed-height images. *Why it works:* the contrast of scale is extreme but used once; the doodles and the clock make a technically polished site feel human. *Lesson:* the clock as a small, constant studio detail; one dramatic type moment per page; work grouped and opened in place. *Not for us:* the monospace (now a template tell), the letter-by-letter animations, and the PP Migra typeface itself (a paid font).

**Alex Hazel** (alex-hazel.com). A header of name, index, a live local clock, information and agency. The homepage is a horizontal strip of photographs at equal widths and natural heights, top-aligned, with three-line captions. The index is a plain alphabetical list of every work, with an image preview on hover. Project pages pair the first image with credit columns (Work, Team, Summary), then a sequence of images at natural ratio. On a phone, a single column keeps the clock in the header. *Why it works:* the website has almost no design of its own, so each shoot keeps its own colour and mood; curation happens in two tiers (selected images, then a complete list as text). *Lesson:* two-tier curation; credits as content. *Not for us:* scroll that moves the page sideways (disorienting and poor for accessibility).

### 11.2 Principles that recur

1. **The work carries the colour; the site carries the order.** Every strong reference keeps its own chrome quiet and lets the imagery supply colour. The earlier concepts did the opposite: sage and olive bands competed with work that is loud red and orange collage.
2. **Few type sizes, far apart.** HAS, Alex Hazel and SSENSE use two or three sizes with a large gap between them. A graded scale of many middle sizes looks templated.
3. **Natural proportions, consistent treatment.** Images keep their ratio; consistency comes from how they are shown (the same surface, light and spacing), not from the same crop.
4. **Print is shown as an object, handled.** MacGuffin, Bureau Borsche, Zak Group and Apartamento all do this.
5. **Two tiers of curation.** A small image-led selection plus a complete index as text, with previews on hover and focus. This also solves the three projects that have no images.
6. **Credits are content.** Role, team and deliverables are set as a designed block. For a graduate whose work is partly team-based, this turns honesty into credibility.
7. **One human detail.** The doodles, the handmade wordmark and the clock. The two references Zafran chose himself (HAS and Alex Hazel) both put a live clock in the header. That supports keeping the clock, and suggests it belongs as a constant detail rather than as the hero.
8. **Interaction serves looking.** Hover and focus previews, and opening in place, help. Intro gates, sideways scroll, letter scrambles and pop-ups do not.

### 11.3 Honest critique of the paused board drafts

- **Printed matter:** competent and safe. It reads like a well-run publisher's shop, and the half-page sage panels are the same colour-blocking that was rejected before.
- **The atelier:** the weakest. Drop-shadowed piles of digital files read as a mock-up template or a moodboard, not a studio. Without real photographs it cannot be credible.
- **The campaign:** generic dark agency mode, and the image wall crops the covers.
- **Point of view:** the strongest typographically (the research question set as the opening statement), but it is text-heavy and does not yet give the work its drama.

The four were useful for separating ideas, but none is good enough on its own. The research points to one direction that combines the best of each.

### 11.4 Proposed direction: Torn and Set

**The idea.** Zafran's most important work is torn paper, reassembled: faces ripped apart and pasted back, about reputations torn down and rebuilt. The website should be built from the same tension. It is a precisely typeset page (the set), opened in a few deliberate places by a real tear (the torn) through which the work appears. McQueen's precision is in the setting; the drama is in the tear. The idea comes from his own work, so it cannot be mistaken for another portfolio.

**The tear.** The edges come from Zafran's own scanned booklet pages (the torn red paper on page 15, for example), not from stock, so the device is his own material. The rules for using it:
- once per page at most;
- it frames the work and never covers it;
- on a project page, it reveals that project's own key image, so each project gets its own personality inside one shared device;
- where a project has no image, the tear reveals sage paper with the title, which is honest rather than an empty placeholder.

How it is built: a CSS mask using his scanned edge as an image, with no WebGL and no animation library, at £0. On the homepage it opens once as the page loads or scrolls (the single orchestrated moment); with reduced motion it is simply open.

**The invitation (homepage and clock).** A fashion show invitation states three things: who, when and where. The homepage is Zafran's invitation: his name, the live time, and Harrogate. This gives the clock a fashion-native reason to exist, instead of being a widget we are protecting. On the homepage it is set as the invitation line at reading size. On every other page it becomes a small constant in the header zone, as at HAS and Alex Hazel (this changes the header's contents, so it needs approval).

**Typography.** Instrument Sans stays as the precise voice for navigation, credits and reading, and the header keeps its condensed name. The second voice is **Instrument Serif**, mainly in italic, used for very few words at display sizes: statements, project titles, the invitation. It is free (OFL licence), drawn as a companion to Instrument Sans, and narrow and theatrical enough to carry the drama.
- **My challenge to this choice:** Instrument Serif has become fashionable since 2024. It would only read as fresh if it is used sparingly and set with care (tight tracking, at about 56 to 80 px, never in body text).
- **The alternative to test against it:** Newsreader, which is more bookish and safer.

**Colour, retained and redistributed.**
- **Off-white:** the paper, about 85 per cent of every screen.
- **Olive:** the ink, used for type.
- **Sage:** only the underlayer, seen inside a tear and as the mount behind printed objects. It is never used as decorative bands.
- **Terracotta:** reserved for things that are live (links, focus, the clock's seconds). It deliberately echoes the red of the work, so it becomes the thread between the site and the collage.

**How the pages work as one collection.**
- **Home (the invitation):** the invitation line and live time, one sentence of introduction, then the tear opens on Cancel Me, Not! Below it, a short selection of three or four pieces at natural ratio, with credits.
- **Projects (the running order):** every project complete as text, set like a show's running order: title in serif italic, a one-line descriptor, and role. A small torn preview appears on hover or keyboard focus, and is shown inline on phones. The categories stay. The three projects without images are as complete as the others.
- **Project page (one look):** a tear reveals the project's key image, followed by the credits block (role, team, deliverables, year) and the work in sequence at natural ratio, with printed pieces shown on a sage mount.
- **About (the designer's notes):** a typeset page with the paperclip photograph as the one physical object clipped to it. The paperclip and the tear speak the same paper language, so the retained element belongs to the concept rather than sitting beside it.
- **Publications:** the booklet as an object, opening into the existing flipbook.
- **Contact:** closes the invitation logic, set as the reply card. *Risk:* this can become fancy dress. The words stay plain ("Contact", the address); only the composition carries the idea.

**Interaction rules.**
- One tear moment per page.
- Previews on hover and focus.
- A quiet crossfade between pages.
- No sideways scroll, no intro screen, no letter animations, no cursor effects.

**Where it could fail, and the mitigation.**
- **Torn paper is a common template trope.** Mitigation: his own scans only, precise placement, once per page. If it starts to look like a template, that is the signal to remove it, not to add more.
- **Serif italic statements can feel affected.** Mitigation: they are limited to titles and the invitation.
- **Weak imagery breaks it.** Mitigation: the index works fully without images.

### 11.5 Limitations in the imagery and content

- **Cancel Me, Not! carries the direction.** Its booklet pages are high quality; the five detail crops are small (330 to 470 px wide) and only suit thumbnails.
- **One image each** for FC Yeah!, AF-Binary and Beyond Binary. The Beyond Binary file is named "test-image-cover" and needs confirming.
- **Evoke, BERSIH and We Matter Too** have no images on the site. The index handles this, but their project pages will be text-led until images are available.
- **Printed pieces** exist only as flat files and digital mock-ups. Flat pages on a sage mount work for now, with no fake shadows. Photographs of the real booklet being handled would lift the direction most, but they are not a prerequisite.
- **About text:** the personal paragraph is still a placeholder, and the skills entries are lorem ipsum.
- **Credits:** the team credit on FC Yeah! (CV versus site) and on the Evoke competitor analysis needs confirming before credits become a design feature.

---

## 12. Torn and Set, reassessed; proposed concept: On the Record (5 December 2026)

### Verdict on Torn and Set: not strong enough. Do not proceed.

1. **Distinctive?** No. Torn paper is a widely used template texture. Using Zafran's own scans makes it better made, not more original.
2. **Memorable?** For one page. The second tear is predictable, and the fifth is wallpaper.
3. **Sophisticated?** It relies on one device. Take the tear away and what is left (a typeset page, a serif, an invitation metaphor) is conventional.
4. **Original across the whole site?** No. Worse, it forces the look of one project (Cancel Me, Not!) onto all of them. FC Yeah!, AF-Binary and BERSIH have nothing to do with torn paper.
5. **Would I present it to a demanding client?** No. It is a moodboard idea, not a direction.

**The root mistake:** it borrowed the surface of one project instead of finding the idea that runs through the whole body of work.

### The idea that runs through the work

| Project | What it is about |
|---|---|
| Cancel Me, Not! | Reputation: who is cancelled, and who is allowed back |
| We Matter Too | Visibility: LGBTQ+ voices in fashion |
| BERSIH Malaysia | Voice: young and first-time voters |
| AF-Binary, Beyond Binary | Identity beyond binaries |
| FC Yeah! | A literal mouth, shouting |
| Evoke | A second life for clothes, and for a shop's identity |
| His discipline (PR, communications) | The professional management of public voice and reputation |

**The through-line is public voice: who gets heard, who is silenced, who gets a second chance, and who speaks for whom.** This is not decoration. It is what Zafran's work is about, and it is exactly what PR and communications employers hire for.

### Proposed concept: On the Record

"On the record" means two things, and the site uses both without spelling either out:
- a **statement made publicly, attributed and dated**, which is the language of PR and journalism;
- a **record**, as in an album, a body of work with its own sleeve, world and era.

What the thinking behind the artists contributes (method, not look):
- **reputation:** a body of work about public narrative and cancellation, reclaimed by the artist. This is the same subject as Cancel Me, Not!
- **Taylor's Version:** authorship and ownership made visible.
- **The Great Impersonator:** speaking in other people's voices. Communications work is exactly that: writing in a brand's voice.
- **Album eras generally:** each record has its own visual world, and the discography is held together by an idea, not by one texture.

How it shapes the site:
1. **Each project is a record with its own world.** It opens in the project's own visual language, built only from its own material: Cancel Me, Not! in torn paper and red, FC Yeah! in black ink and red, AF-Binary in violet halftone, Beyond Binary in glitch. The tear survives here, but only on Cancel Me, Not!, where it belongs. The site's own palette stays as the frame, and the colour comes from the work.
2. **Every record has liner notes.** After the opening, each project switches to one shared, beautifully typeset credits format: concept, research, art direction, photography, team, deliverables, year. The opening speaks in the project's or brand's voice (impersonation); the liner notes say plainly what Zafran did (authorship). Collaborative work is credited accurately, and that honesty becomes the design.
3. **The clock becomes the timestamp.** Anything said on the record is dated and timed. The homepage opens with a live timestamped statement (time, Harrogate, then his line). On the other pages the clock is a small constant, like the time on a record. This is a reason for the clock that comes from the concept.
4. **On the record and off the record.** Two typographic voices. On the record (finished work, credits, facts) is set in Instrument Sans. Off the record (process, research findings, opinion, such as the closing page of his booklet) is set in a second voice and appears as margin notes, revealed on hover or focus and always visible on phones. These are the hidden details, and each one carries real content, such as 8 interviews, 50+ respondents, or who the experts were. They are never decoration.
5. **The retained elements gain meaning.**
   - The paperclip photograph is a photo clipped to a press file, so About becomes his file.
   - The header is the masthead of every record.
   - Terracotta marks what is live: the clock, links and focus.
   - Contact borrows the press-release convention ("For further information"), in plain words.
6. **Rhythm.** The pacing alternates between loud and calm: an immersive record opening, then calm liner notes. The drama is in the openings; the authority is in the notes.

**Explicitly banned:** typewriter fonts, redaction bars, rubber stamps, vinyl or record-player imagery, a press-release homepage, and torn paper outside Cancel Me, Not!

### Weaknesses, honestly

- **The idea depends on Zafran's own words.** The off-the-record notes and the homepage statement must be his. I will not invent opinions. The only stated view on file is the closing page of the booklet.
- **Three projects have no images,** so they cannot have a record opening. They become records with liner notes only. That is honest, but visually quieter.
- **The double meaning may go unnoticed.** That is acceptable: the surface still reads as a clean, well-credited portfolio, and the depth rewards people who notice.
- **The openings have to be genuinely art-directed per project.** That is more design work than a single template. It is the price of individuality.
- **It is unproven until seen.** Its visual strength depends on the execution of the openings and the typographic craft of the liner notes.

### Decision needed

Whether Zafran wants his portfolio framed around public voice and reputation. That framing defines his professional positioning, so it is his decision before any proofs are made.

---

## 13. Creative reference panel: methods, tensions and decisions (5 December 2026)

The panel is studied for **method**, not look. Nothing from any of them is to be imitated: not imagery, typefaces or signature styles.

### 13.1 What each contributes

| Reference | Method worth taking | What it means for this portfolio |
|---|---|---|
| Anna Wintour | The edit: deciding what leads, what is cut, what the cover story is | Cancel Me, Not! is the cover story. Fewer things compete at the top. Every page has one lead element |
| Alexander McQueen | Craftsmanship serving an idea; precision inside drama | The frame (type, spacing, credits) is executed with tailoring precision, so the drama in the project worlds reads as intended, not messy |
| John Galliano | Theatre and narrative; each show is a story with a world | Each project opening is staged as a scene, not a thumbnail |
| Halsey | Each album is a complete universe (story, image, type) | A project page is a universe built from its own material, not a template with a new image |
| Taylor Swift | Continuity across eras; meaning planted in details; reclaiming authorship (*reputation*, *Taylor's Version*) | Liner-note credits state exactly what Zafran did; the details reward attention but are never the only route to key information |
| Lady Gaga | Every era reinvents the look, yet the authorship stays recognisable: *The Fame Monster* (dark glamour), *Born This Way* (identity and symbolism), *ARTPOP* (art meets pop), *Chromatica* (a world held together by colour), *Mayhem* (2025: monochrome, gothic, a face seen through shattered glass) | Individual worlds inside one identity. What stays constant is the author's voice and frame; what changes is the world |
| Raf Simons | Youth culture, music and subculture turned into concepts with real meaning; a label that began as a youth-culture line in 1995; intellectual depth with visual impact | Every visual device in a project world must come from that project's research or subject, never from decoration |
| Nick Knight | Image-making beyond still photography; fashion best seen in motion (SHOWstudio, founded 2000; the first live-streamed show, McQueen's Plato's Atlantis, 2009) | Zafran's imagery and films are primary content, not illustration. Movement comes from his real films (the Cancel Me, Not! and FC Yeah! short films), not from interface effects |
| Cho Gi-Seok | Surreal precision: flowers, orchids, nature and technology in unexpected but exact relationships; "the harmony of opposites"; graphic design training behind the photographs | Calm frame, loud work: the opposition is the harmony. At most one unexpected juxtaposition per project, made only from real material |

### 13.2 Where they contradict, and the decision taken

1. **Wintour's restraint and edit versus Galliano's and Gaga's excess.** *Decision:* edit the frame, dress the worlds. Excess is allowed only inside a project world. The header, typography, spacing and liner notes stay disciplined everywhere.
2. **Raf's intellectual depth versus pop spectacle.** *Decision:* depth wins. Spectacle is allowed only when it carries meaning from the project's research.
3. **Knight's motion versus Cho's stillness (and performance and accessibility).** *Decision:* stillness by default. Motion comes only from Zafran's real films. No decorative interface animation, and reduced motion is respected.
4. **Swift's hidden details versus recruiter clarity.** *Decision:* key facts (role, team, deliverables, year) are always visible. Hidden layers only add.
5. **Halsey's and Gaga's reinvention versus a consistent professional identity.** *Decision:* reinvention happens at project level, never at site level. The site itself does not change eras.

### 13.3 Not appropriate for this portfolio

- Celebrity-scale spectacle, such as video backgrounds and loading screens.
- Imagery that has to be fabricated or generated to fill a world.
- Surrealism for its own sake.
- Any echo of these artists' recognisable visuals.
- Easter eggs that hide essential information.

### 13.4 The resulting rule set for On the Record

- **Constant (the author):** header, palette, Instrument Sans and Instrument Serif, the liner-notes credits format, the clock as timestamp, page rhythm and spacing.
- **Variable (each world):** opening composition, image treatment, transition into the liner notes, and which of the project's own colours and textures lead. All of it comes from that project's material.
- **Test for every device:** can it be traced to the project's own research, subject or material? If not, it is decoration and is removed.

---

## 14. On the Record: first visual proofs (5 December 2026)

The proofs are private: images were sent directly to Zafran and are not published here, because they show the private booklet pages. They were built with real content and assets only, and checked at 1440 x 900 and at phone width (390 px). Pages covered: Home (two hover states), Projects (two hover states), Cancel Me, Not! (complete page) and FC Yeah! (flexibility test).

### What the proofs establish

- **Home: the shelf.** The seven projects stand as record spines. The open one shows its full sleeve at natural ratio, and hovering or keyboard focus pulls another forward. The work supplies all the colour; the frame stays calm. The live clock is set in the serif as the record's timestamp, next to the statement.
- **Projects: a running order.** A typeset list with a sleeve preview that changes on hover and focus. Cancel Me, Not! leads as the cover story. On phones every project is complete as text, with thumbnails only where images exist.
- **Cancel Me, Not!: its own world.** A terracotta opening with the cover as a printed object and the booklet's own line, "Cancel culture fades but creativity lasts". A tear (on this project only) leads into the liner notes, followed by the booklet spread, the chapters, the research with Zafran's own note on how the research was handled, the Instagram campaign, and his closing statement.
- **FC Yeah!: a different world.** Olive ground, a condensed shout and the inked mouth, ending with a hard straight cut instead of a tear. The liner notes credit the team accurately: five teams, with Zafran's image-making work identified.

### Self-critique, fixed before sharing

- The Cancel Me, Not! title had been repeated beside the cover's own title; it was removed so the booklet's line leads.
- A margin note overclaimed ("every spread"); it now says "the visual chapters".
- The Instagram section composition was weak; it was rebalanced.
- A bug made every preview image show at once on the Projects page; fixed.
- Coloured placeholder swatches on phones were removed.
- A non-palette pink was removed from FC Yeah!
- "Worked alongside" was repeated four times in the team roster; removed.

### Remaining weaknesses, stated honestly

- **The Projects page is the most conventional of the three.** It is a well-made list; the record idea lives only in the preview.
- **The tear edge is generated, not scanned.** It needs a real edge from Zafran's own paper before it can be final.
- **FC Yeah! has no work sequence.** Only one image exists; the 32 campaign visuals are needed.
- **Three projects** (Evoke, BERSIH Malaysia, We Matter Too) have no images, so their spines are plain colour.
- **Not yet designed:** About, Publications, Contact.

---

## 15. Added eras: what they change (5 December 2026)

These were studied for method, not look. Only the principles that change a decision are recorded.

| Era | Method | Decision it changes |
|---|---|---|
| Halsey, *Badlands* | A place as the metaphor for a state of mind; the whole record lives in one invented world | Each project world comes from the place its work was made or shown (Neepsend Social Club and Kommune for FC Yeah!, the zine's torn-paper wall for Cancel Me, Not!) |
| Halsey, *hopeless fountain kingdom* | Two houses, each with its own colour and symbols, inside one story | The palette is the "house" system: each project is assigned one palette colour as its ground, so worlds differ but stay in one family |
| Halsey, *Manic* | Deliberately varied languages held together by one author's voice | Nine projects can look different; the liner notes, type and frame are the constant voice |
| Halsey, *If I Can't Have Love, I Want Power*; *The Great Impersonator* | Staged imagery; authorship through reinterpretation | Project openings are staged scenes made from the project's own images |
| Taylor Swift, *folklore* and *evermore* | Sister records: continuity with room to evolve; restraint; atmosphere | **Sister projects are presented as pairs.** Beyond Binary (trend research) and AF-Binary (the brand proposal that came out of it) are both from the same 2024 module. Evoke and Gadis Semasa were the same consultancy module at two institutions |
| Taylor Swift, *reputation* | Reclaiming a public narrative with strong contrast | Cancel Me, Not! is the cover story and the strongest contrast on the site |
| Taylor Swift, *Taylor's Version* | Ownership made visible | The liner notes separate "my work" from "the team's work", using the credits Zafran published himself (for example "Photography and art direction: Zafran Zakaria" on the FC Yeah! images) |

---

## 16. Design system: one portfolio, many worlds (5 December 2026)

### 16.1 The identity in one sentence

**A calm, precisely typeset frame that holds loud, distinct project worlds.** The frame is the author: always the same voice, structure and quality. The worlds are the work: each one is built from its own material. The site must work for a visitor who never notices the "record" idea. The metaphor shapes decisions; it is never a theme the visitor has to decode.

### 16.2 Fixed everywhere (the frame)

- **Header:** existing structure, mark, name and navigation, on off-white; 84 px on desktop, 64 px on phones.
- **Palette:** off-white `#EEF1ED`, olive `#484527`, sage `#A3B18A`, light sage `#CDD5BE`, terracotta `#9A3F24`. No other colours in the interface. Colour beyond these comes only from Zafran's images.
- **Two typefaces** (both free, open-source licence): Instrument Serif and Instrument Sans.
- **Liner notes:** the same credits block on every project page.
- **Grid, spacing scale, easing and durations** (below).
- **The live clock and weather:** on the homepage only, as one designed element.

### 16.3 Variable per project (the world)

- The opening composition.
- Which palette colour is the ground (one per project, like houses in a story).
- The transition from opening to content: the tear for Cancel Me, Not!, a hard cut for FC Yeah!, others to be decided from their material.
- Image arrangement.
- At most one display treatment drawn from the project's own type, only inside its opening (for example the condensed shout for FC Yeah!).

**Every variable must trace back to the project's own research, subject or material. If it cannot, it is removed.**

### 16.4 Typography

| Role | Face | Size (desktop / phone) | Rules |
|---|---|---|---|
| Statement | Instrument Serif, roman | 64 / 40 | Homepage statement and one closing quote per project. Tracking −2% |
| Page and section title | Instrument Serif, roman | 48 / 34 | One per section |
| Project title in lists | Instrument Serif, roman | 34 / 28 | |
| Credit value | Instrument Serif, roman | 24 / 22 | Only inside liner notes |
| Caption title | Instrument Serif, italic | 20 / 19 | Italic marks a voice (caption, attribution), never emphasis |
| Lead text | Instrument Sans | 20 / 18 | Measure 30 to 46 characters |
| Body | Instrument Sans | 17 / 17 | Measure up to 62 characters, line height 1.55 |
| Interface and credits label | Instrument Sans 600 | 13 to 15 | Sentence case; no tracked capitals |
| Object labels | Instrument Sans condensed 700, capitals | 14 | Only the header name and the homepage spines |

That is three display sizes instead of the nine different sizes used in the round 1 proofs.

### 16.5 Layout

- **Grid:** 12 columns, 24 px gutter. Margins scale from 20 px on phones to 48 px on wide screens. Content is left-aligned; nothing is centred except single objects shown on a mount.
- **Spacing scale:** 8, 16, 24, 40, 64, 96 and 128 px. Use 128 between sections and 64 within a section on desktop; 72 and 40 on phones.
- **Rules:** hairlines (olive at 25 per cent) only where they separate items in a list or credits. Never decorative.

### 16.6 Images

- **Natural proportions** for every piece of artwork, cover and photograph. Crops are allowed only for spines and for details clearly marked as details.
- **Printed matter** is shown as an object on a mount, with one standard shadow. Photographs and campaign images are shown flat with no shadow, full-bleed or on the grid.
- **No filters, rounded corners, overlays or duotones** applied by the site. The work's own treatments stay untouched.
- **Resolution:** the source must be at least twice the displayed width. Anything smaller is used only small.
- **Credits:** every image carries its credit where Zafran is not the sole author.

### 16.7 Interaction

- **One easing curve** (a quick start and a soft landing). Three durations: 150 ms for colour, 300 ms for fades and 550 ms for anything that moves in space.
- **Hover and keyboard focus are always identical.** Touch gets an explicit equivalent: the first tap selects, and the visible "View project" link opens it.
- **No scroll-triggered entrance animations.** Content is there when you arrive. Motion appears only where a person caused it, or in Zafran's own films.
- **Page changes:** a 250 ms crossfade where the browser supports it; otherwise an instant change.
- **Reduced motion:** nothing moves.

### 16.8 Information design

- **Liner-note fields:** Role · My work · Team · Client or brief · Made · Research · Tools · When · Result. Only fields with real content appear.
- **Dates:** months written out in prose ("September to December 2024"); years in indexes.
- **Credits:** Zafran's published wording is reused exactly where it exists.
- **Never:** placeholder text, invented figures, or "big number, small label" statistic tiles.

### 16.9 The homepage clock and weather: one element

The clock and weather become one **dateline** under the statement:
- the time in Instrument Serif at title size, with lining figures;
- the seconds as a small terracotta tick that does not shift the layout;
- next to it, in Instrument Sans, the day and date, "Harrogate", and the live weather (line icon, condition in words, temperature).

It works as a set of facts about now, not a widget. On phones it keeps the same two-part structure at a smaller size.

Live behaviour is unchanged from the current site: Open-Meteo, cached for 15 minutes, hidden quietly if unavailable, never shown if the observation is stale. Screen readers hear the time once a minute, not every second.

---

## 17. Asset audit (Zafran's own files) and round 2 proofs (5 December 2026)

### 17.1 What was found on Zafran's computer (read-only; nothing was changed)

| Project | Material found | Use |
|---|---|---|
| FC Yeah! | Graduate portfolio pages 28 to 37: Neepsend Social Club shoot (credited "Photography and art direction: Zafran Zakaria"), the red campaign image, moodboards, Kommune event photography (credited "Photography: Zafran Zakaria") and Zafran's own account of his role | The FC Yeah! page is now complete with real material |
| AF-Binary | AR filter screens, campaign portrait, Instagram mock-up and the project text (graduate portfolio pp. 25 to 27); logo files | Projects page; ready for its own page |
| Beyond Binary | Trend book, research file, brand proposal, summative and **trend film** (FC2 module) | Confirms AF-Binary is the brand proposal of the same module: a sister pair |
| Evoke | Consultancy report, team branding package, research file, slides | Not yet extracted; enough for its own page |
| Vans | Event poster (5400 × 7200), creative strategy manual mock-up, logo | Now on the shelf and Projects page. Year and role still to confirm |
| H&M | Two versions of the October 2022 report (below) | Cover on the shelf and Projects page |
| We Matter Too | 56-page zine | Cover on the shelf and Projects page |
| BERSIH Malaysia | Nothing found | Stays text-led until material is supplied |
| About | Graduate portfolio "About me" text, a course-leader quote (Paul Luke, Sheffield Hallam) | Used as proposed copy, marked for approval |

**Not used:** "Wall torn.jpg" looks like a sourced texture, not Zafran's own material, so it is not used for the Cancel Me, Not! tear. The authentic edge should come from the torn paper in the booklet itself.

### 17.2 Which H&M report to use

Both files are Zafran's individual October 2022 report and carry the same content.
- **(Spreads) H&M Marketing Report.pdf** is the original 2022 InDesign export: 48 pages laid out as A3 spreads, 167 MB, with the higher-resolution images.
- **(Soft-copy) H&M Marketing Report.pdf** is a November 2026 Canva re-export: 94 single A4 pages, 58 MB. It looks the same.

**Recommendation:** use the **Spreads** version as the master, because it is the work as designed and has the better images. Keep the soft copy as a lighter backup. The flipbook pipeline already splits spreads into pages.

**Flag:** much of the report's imagery is H&M and competitor campaign photography. Show it as Zafran's report design, with that context, rather than as his imagery.

### 17.3 Round 2 proofs, judged against the design system

- **Home:** the shelf is kept and now holds all nine projects. Clock and weather are one dateline: the time in Instrument Serif at statement size, a terracotta seconds tick, then the day, Harrogate and the live weather. On touch, the first tap pulls a project forward and the second tap opens it (tested); hover and keyboard focus do the same.
- **Projects:** rebuilt as a curated, image-led page:
  - Cancel Me, Not! as the cover story;
  - FC Yeah! at large scale with a smaller offset image;
  - Beyond Binary and AF-Binary as a sister pair;
  - the INTI work (H&M, Vans, We Matter Too) as a trio at a smaller scale;
  - Evoke and BERSIH as text entries.
- **About:** statement, the paperclip photograph and a four-stop route (Kuala Lumpur, Subang, Sheffield, Harrogate), the course-leader quote, then tools, languages and outside work. The copy is marked "proposed" for approval.
- **Cancel Me, Not!:** consolidated to the three display sizes and the 128 / 64 spacing.
- **FC Yeah!:** completed with the Neepsend shoot, the campaign image, the Kommune event and a five-team roster.

**Remaining weaknesses:**
- The top of About is still close to "statement beside portrait"; the route is the distinctive part.
- The tear is still generated.
- Evoke has material that has not yet been used.
- Vans needs its year and Zafran's role.
- Publications and Contact are not redesigned yet.
- Round 2 includes material not yet public, so it has not been added to the public review page without Zafran's agreement.

## 18. Round 3: creative audit, three directions and evaluation (5 December 2026)

Private proofs only. Nothing implemented, merged or deployed. Proof images contain unpublished booklet pages, so they are shared privately and are not stored on this branch.

### 18.1 Creative audit of round 2 and the live site

- **Diagnosis.** The site has no authorship. Zafran's work is loud and handmade; the site around it is a neutral frame. It looks pleasant because it is quiet, and it is forgettable for the same reason.
- **Predictable:** statement on the left and object on the right; a services sentence as the headline; a condensed serif at medium size; small labels and thin rules on every page.
- **Formulaic:** every page uses the same label, serif heading, paragraph and image sequence.
- **Underused:** the palette only appears as background and link colour; the clock is still a widget beside the headline; interaction stops at hover reveals.
- **Overloaded:** the shelf is the one idea and carries the whole identity.
- **Rule set for round 3:** the site needs its own idea, independent of the projects. Torn paper, halftone and distressed type stay inside Cancel Me, Not! and are never used as site decoration.

### 18.2 The three directions

| | A. The Archive | B. The Show | C. Open Question |
|---|---|---|---|
| Thinking borrowed | Curator, collector (Simons archive, Knight's object studies) | Staging and sequence (McQueen, Galliano, Wintour's running order, Taylor and Halsey eras) | Enquiry and argument (Gaga manifestos, Halsey's framing, Wintour's editor's letter) |
| Idea | Every project is an object with a record | The portfolio is a show: opening time, running order, looks, interludes, credits | Every project starts as a question about culture and ends as an answer |
| Type | Instrument Serif and Sans | Bodoni Moda (OFL) for titles and numerals, Instrument Sans for text | Archivo variable (OFL), each line fitted to the measure by its width axis; Instrument Serif for answers |
| Ground | Off-white, light sage | Dark olive; each project page has its own ground | Off-white; each question takes its project colour when opened |
| Home | Redrawn shelf with the clock as a bookend and a record card on the shelf | Giant Didone clock as the opening card, a running order, nine looks | Index of nine fitted questions; the answer image appears on hover or focus |
| Projects | Filed by format (publications, campaigns, digital, identity) | Programme by season (year), with a preview stage | Ledger of brief, answer, role and image |
| About | Life filed as four records | Programme note and previous seasons | Interview: four questions, factual answers |
| Evoke and BERSIH | The record card is the object | Designed interludes in the running order | Questions carry the page; no image is needed |

Fonts checked: Bodoni Moda, Archivo, Instrument Serif and Instrument Sans are all under the SIL Open Font License 1.1 (OFL.txt in google/fonts), so they are free for commercial use.

### 18.3 Evaluation (1 to 5, same ten criteria)

| Criterion | A | B | C |
|---|---|---|---|
| Creative identity | 3 | 5 | 4 |
| Sophistication | 4 | 5 | 3 |
| Originality | 3 | 4 | 3 |
| Art direction | 3 | 5 | 3 |
| Professional credibility | 4 | 4 | 5 |
| Project presentation | 3 | 4 | 4 |
| Cohesion without repetition | 4 | 4 | 5 |
| Usability | 4 | 3 | 4 |
| Accessibility | 4 | 3 | 4 |
| Performance | 4 | 3 | 4 |
| **Total** | **36** | **40** | **39** |

**Recommendation: B, The Show.** It gives the strongest visual confidence and fashion literacy, it turns the clock into the opening moment, and it allows each project to have its own composition.

Its known risks need these conditions:
- Didone typefaces are a fashion-magazine default, so Bodoni Moda is only used at 28 px and above.
- The running order must stay one click away for recruiters.
- Full-bleed images need lazy loading.
- No scroll-jacking.

Zafran asked at 22:12 to keep the shelf as the homepage signature, so the next iteration combines B's world with a redeveloped shelf (18.5).

### 18.4 Necessary, optional and unnecessary (for B)

- **Necessary:**
  - live clock and weather card;
  - running order or shelf as the index;
  - four or five composition types, art-directed per project;
  - interludes for projects without images;
  - facts first and credits last on project pages;
  - reduced motion support;
  - lazy images.
- **Optional:**
  - the sideways reel on Cancel Me, Not!;
  - native View Transitions between pages (free, no library);
  - J and K keys to step between looks.
- **Unnecessary complexity:** scroll-jacking or snap, cursor followers, WebGL, autoplay video, sound.

### 18.5 Material gaps (real material only)

Still needed from Zafran:
- Evoke identity files (on the Mac, not staged);
- the Beyond Binary trend book;
- the BERSIH posters (none found);
- the Vans year and role;
- approval of all proposed copy, including the Open Question questions.

Unused but available:
- H&M spreads (recommended master);
- We Matter Too interior spreads;
- FC Yeah! event photographs with credits (graduate portfolio pp33 to 36).
