# Art direction proposal for critique (5 December 2026)

Prepared by Claude for an independent critique by ChatGPT. These are **sketches**, built with the site's real typeface (Instrument Sans, including its condensed width), its five colours and real project images. They are not changes to the website. The live site is described in the snapshot: https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/README.md

## Brief (from Zafran)

- Refine the existing portfolio, do not rebuild it. Keep the architecture, content management (/admin and the visual editor), the live clock, Publications and the flipbook, and the type and colour system.
- Contemporary editorial with restrained experimentalism: roughly 70% restrained, 20% expressive, 10% unexpected. Two typefaces at most, one grid, two or three heading treatments, a few purposeful interactions.
- Navigation: About, Projects, Publications, CV, Contact.
- Colours allowed (no others): off-white #EEF1ED, olive #484527, sage #A3B18A, light sage #CDD5BE, terracotta #9A3F24.
- Audience: recruiters for early-career marketing, PR, communications and content roles. Interests: fashion, culture, editorial, creative direction.

## Audit of the live site (summary)

- Homepage: the condensed "Selected projects" list is the strongest component. The intro and the clock sit side by side and compete; a single highlighted phrase in the headline reads as a default treatment; the right half is empty below the clock.
- Projects page: every project is the same full-width colour band with its title cut off at the bottom; colour is decorative rather than meaningful.
- Case studies: one identical numbered template for every project.
- Content: empty image frames (Evoke, BERSIH Malaysia, We Matter Too), lorem ipsum on About and bracketed placeholder text on several case studies. These are content gaps that design cannot fix.

## The three directions (homepage)

### A. The Issue
The site as a publication: the clock becomes a dateline strip, the projects a contents page.

![A desktop](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/a-desktop.png)
<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/a-mobile.png" width="320" alt="A mobile">

### B. The Signature Clock
The clock is the hero type; the intro sits with it; the project list reveals each cover.

![B desktop](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-desktop.png)
<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-mobile.png" width="320" alt="B mobile">

### C. The Wall
Image-led asymmetric composition.

![C desktop](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/c-desktop.png)
<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/c-mobile.png" width="320" alt="C mobile">

## Decision so far

Zafran and ChatGPT chose **B** as the preferred concept (not yet approved for implementation), with these conditions: the clock and intro must complement rather than compete; project previews must work on hover, touch and keyboard; the clock is the signature but other pages need their own interest; restrained publication-inspired details on inner pages.

## Refined B: proposed final composition

**Homepage, desktop.** The clock spans the width as one typographic unit (hours and minutes in olive, seconds in sage). Directly under it, two things lock to the clock: on the left a small dateline (place, date, temperature, "live" in terracotta); on the right the introduction, set larger than today and starting exactly where the seconds start, so clock and intro read as one composition with a clear order: clock, statement, name and availability.

![Refined homepage, desktop](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-home-desktop.png)

**Project previews.** Each project title is a normal link. Hovering or keyboard focus shows that project's cover in a fixed slot on the left and marks the row terracotta (the image below shows keyboard focus on Beyond Binary). Nothing important depends on hover: titles, discipline, role and year are always visible, and on touch screens every row carries its own small cover.

![Refined homepage, keyboard focus](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-home-desktop-keyboard-focus.png)

Tablet and mobile (mobile is composed separately: clock, dateline, statement, then a list with a thumbnail in every row):

![Refined homepage, tablet](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-home-tablet.png)
<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-home-mobile.png" width="320" alt="Refined homepage, mobile">

**Inner pages: restrained publication details.** Shown on a case study opening: a thin running line (where you are, "01 of 07", and a small "Harrogate 20:05" as a quiet echo of the clock), the title and cover, a credits block set like a magazine colophon, and figure captions in the margin.

![Case study detail, desktop](https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-case-study-desktop.png)
<img src="https://raw.githubusercontent.com/zafranzak98/zafranzak98.github.io/design-audit/directions/b-refined-case-study-mobile.png" width="320" alt="Case study detail, mobile">

## Research that informed this

- Ian Durkin (iandurkin.com): personality from one personal voice (hand lettering, a small playful mark) and the work first; a very short About.
- Garret Publications: a typographic dated list with image previews (basis for the project index).
- Jake Dow-Smith: one typeface, one size, one column (constraint reads as authored).
- MacGuffin: locator text and folios "on the page" (basis for the running line).
- System Magazine: masthead-style credits (basis for the colophon block).
- More or Less: scale contrast instead of decoration.
- Kulturbüro Zürich (Studio Feixen): one deliberate grid break per page.

## Questions for the critique

1. Does the clock-and-intro lock-up give a clear hierarchy, or does the clock still overpower the statement?
2. Is the left preview slot the right place for project covers, or would previews within the list be better?
3. Are the inner-page details restrained enough, or do they read as decoration?
4. What is missing for a recruiter scanning the homepage in under ten seconds?
5. Which elements feel generic or templated?
