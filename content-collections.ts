import { defineCollection, defineConfig, defineSingleton } from '@content-collections/core'
import { addressOf } from './src/lib/project-urls.js'
import { z } from 'zod'

// Preview builds (the test website) include drafts. Production builds leave them out
// completely, so no draft text or draft image path is ever part of the production site.
const PREVIEW = process.env.VITE_SITE_MODE === 'preview'

const image = z.object({
  image: z.string().optional(),
  alt: z.string().optional(),
  caption: z.string().optional(),
})
const figure = z.object({ figure: z.string(), label: z.string() })
// A titled set of images that belong together, such as consecutive pages of a report, shown whole and in order.
const board = z.object({ title: z.string().optional(), note: z.string().optional(), rows: z.array(z.number().int().positive()).optional(), slideshow: z.boolean().optional(), images: z.array(image) })

// The five approved palette colours. No others.
export const OPENING_COLOURS = ['Olive', 'Sage', 'Light sage', 'Off-white', 'Terracotta'] as const
export const PROJECT_TYPES = [
  'Individual project',
  'Team project (lead)',
  'Team project (member)',
  'Freelance',
  'University project',
  'Personal project',
] as const
export const DESIGNS = ['cancel-me-not', 'fc-yeah', 'evoke', 'about-face', 'bersih'] as const

const projects = defineCollection({
  name: 'projects',
  directory: './content/projects',
  include: '*.md',
  parser: 'frontmatter-only',
  schema: z.object({
    title: z.string().min(1).max(60),
    status: z.enum(['Draft', 'Published']),
    page_type: z.enum(['Full case study', 'Listed only']),
    category: z.string().min(1),
    // Web address override from the editor. Empty means the address follows the title.
    url: z.string().optional(),
    featured: z.boolean().optional(),
    homepage_label: z.string().max(70).optional(),
    order: z.number().optional(),
    // The homepage (desktop icons and Selected projects) keeps its own order, so reordering the lists does not move it.
    homepage_order: z.number().optional(),
    design: z.enum(DESIGNS).optional(),
    summary: z.string().min(1).max(220),
    opening_colour: z.enum(OPENING_COLOURS),
    cover: image.optional(),
    cover_before: image.optional(),
    role: z.string().min(1).max(60),
    project_type: z.enum(PROJECT_TYPES),
    type_detail: z.string().optional(),
    when: z.string().min(1),
    year: z.number().int().optional(),
    deliverables: z.array(z.string()).optional(),
    tools: z.array(z.string()).optional(),
    objective: z.string().optional(),
    what_i_did: z.string().optional(),
    what_team_did: z.string().optional(),
    research: z
      .object({
        stats: z.array(figure).optional(),
        text: z.string().optional(),
        extra: z.string().optional(),
        moodboard: image.optional(),
        // A set of moodboards, each shown whole at its own shape (for example A4 landscape), never cropped.
        moodboards: z.array(image).optional(),
        // 'pairs': the boards alternate current, proposed, and the gallery shows them as two matching groups.
        moodboard_layout: z.enum(['grid', 'pairs', 'row']).optional(),
        // Research slides (for example a 16:9 R&D presentation), each whole, shown at the end of Research & thinking as a
        // carousel with arrows on the slide and a full-size viewer (Beyond Binary, AF-Binary; Zafran 10 Dec 18:08).
        slides: board.optional(),
      })
      .optional(),
    // Earlier or related research of the person's own that is not part of this project's main work,
    // shown as a separate labelled box at the end of Research & thinking (Zafran, 9 Dec 22:23).
    // Text only; `project` is the file name of a related project, linked by its current address.
    related_research: z
      .object({
        tag: z.string().optional(),
        title: z.string(),
        text: z.string().optional(),
        themes: z.array(z.string()).optional(),
        project: z.string().optional(),
        project_label: z.string().optional(),
        links: z.array(z.object({ label: z.string(), url: z.string() })).optional(),
        // Research pages in order (left, right, left, right...), shown under the box as a small flipbook of whole spreads, at screen size with no full-size link (Zafran 10 Dec 08:48).
        spreads: board.optional(),
      })
      .optional(),
    // Analysis pages (for example a SWOT or a marketing mix), in titled groups, shown after the research.
    analysis: z.array(board).optional(),
    // Titled groups of the work, shown after the key piece and supporting images.
    work_groups: z.array(board).optional(),
    key_piece: image.optional(),
    supporting: z.array(image).max(3).optional(),
    supporting_note: z.string().optional(),
    film: z.object({ url: z.string().optional(), caption: z.string().optional(), thumbnail: z.string().optional(), alt: z.string().optional() }).optional(),
    // Long recordings (for example expert interviews) shown as compact cards in Research & thinking,
    // not as full players. The link is kept exactly as entered.
    interviews: z
      .array(
        z.object({
          title: z.string(),
          url: z.string(),
          name: z.string().optional(),
          role: z.string().optional(),
          duration: z.string().optional(),
          thumbnail: z.string().optional(),
          alt: z.string().optional(),
          takeaways: z.array(z.string()).optional(),
          moments: z.array(z.object({ time: z.string().regex(/^\d{1,2}(:\d{2}){1,2}$/, 'A time such as 18:45 or 1:02:05'), label: z.string() })).optional(),
        }),
      )
      .optional(),
    context: z.object({ image: z.string().optional(), alt: z.string().optional(), text: z.string().optional() }).optional(),
    gallery: z.array(image).optional(),
    gallery_note: z.string().optional(),
    results_label: z.string().optional(),
    results: z.array(figure).max(4).optional(),
    outcome_note: z.string().optional(),
    skills: z.array(z.string()).optional(),
    link: z.object({ label: z.string(), url: z.string() }).optional(),
    // The project's own book in Publications: a page on this site, opened in the same tab, shown in Outcomes.
    publication_link: z.object({ label: z.string(), url: z.string().regex(/^\/publications\/[^/]+\/$/, 'A Publications address, for example /publications/h-m-marketing-report/') }).optional(),
    // Selected posts from the project's Instagram account, shown as a grid under the work. Each tile
    // links to its post; the username adds a "View the full archive and follow" link.
    instagram: z
      .object({
        username: z.string().regex(/^[A-Za-z0-9._]{1,30}$/, 'Only the username, for example the.wemattertoo (no @ or link)'),
        intro: z.string().optional(),
        posts: z.array(z.object({ image: z.string(), alt: z.string().optional(), label: z.string().optional(), title: z.string().optional(), url: z.string().url() })).optional(),
      })
      .optional(),
    // Section titles and small labels on the page; empty ones use the standard wording.
    labels: z
      .object(Object.fromEntries(['overview', 'research', 'work', 'outcomes', 'role', 'type', 'when', 'deliverables', 'tools', 'what_i_did', 'what_team_did', 'skills'].map((k) => [k, z.string().optional()])))
      .optional(),
    // Search and sharing. Each one falls back to the title, summary or cover image when empty.
    seo: z
      .object({ title: z.string().max(60).optional(), description: z.string().max(160).optional(), image: z.string().optional() })
      .optional(),
    // Desktop homepage (desktop-redesign). All optional: the icon falls back to the cover and the title,
    // and the position to automatic placement, so a new project appears on the desktop with no code.
    desktop: z
      .object({
        label: z.string().max(32).optional(),
        icon: z.string().optional(),
        x: z.number().min(0).max(100).optional(),
        y: z.number().min(0).max(100).optional(),
      })
      .optional(),
  }),
  transform: (doc, { skip }) => {
    if (doc.status === 'Draft' && !PREVIEW) return skip('draft')
    // slug: the file name, the project's permanent internal ID. address: the last part of its URL.
    return { ...doc, slug: doc._meta.path, address: addressOf(doc) }
  },
})

const categories = defineCollection({
  name: 'categories',
  directory: './content/categories',
  include: '*.md',
  parser: 'frontmatter-only',
  schema: z.object({
    name: z.string().min(1).max(40),
    intro: z.string().optional(),
    order: z.number().optional(),
  }),
  transform: (doc) => ({ ...doc, slug: doc._meta.path }),
})

const about = defineSingleton({
  name: 'about',
  filePath: './content/about.md',
  parser: 'frontmatter-only',
  schema: z.object({
    intro: z.string(),
    intro_more: z.string().optional(),
    languages: z.array(z.string()).optional(),
    portrait: image.optional(),
    portrait_caption: z.string().optional(),
    skills: z.array(z.object({ title: z.string(), text: z.string().optional() })).optional(),
    education: z
      .array(
        z.object({
          qualification: z.string(),
          course: z.string().optional(),
          institution: z.string().optional(),
          years: z.string().optional(),
          result: z.string().optional(),
          note: z.string().optional(),
        }),
      )
      .optional(),
    experience: z
      .array(
        z.object({
          years: z.string(),
          role: z.string(),
          organisation: z.string().optional(),
          note: z.string().optional(),
        }),
      )
      .optional(),
  }),
})

// Publications (approved 25 Nov 2026): books shown as flipbooks, made from private original PDFs by
// scripts/publications.mjs, and links to articles published elsewhere.
export const PDF_LAYOUTS = ['Automatic', 'Single pages', 'Spreads'] as const
const publications = defineCollection({
  name: 'publications',
  directory: './content/publications',
  include: '*.md',
  parser: 'frontmatter-only',
  schema: z.object({
    title: z.string().min(1).max(80),
    status: z.enum(['Draft', 'Published']),
    kind: z.enum(['Book', 'Article link']).optional(),
    order: z.number().optional(),
    description: z.string().max(400).optional(),
    project: z.string().optional(),
    year: z.number().int().optional(),
    original: z.string().optional(),
    pdf_layout: z.enum(PDF_LAYOUTS).optional(),
    cover_page: z.number().int().min(1).optional(),
    url: z.string().optional(),
    source: z.string().optional(),
    cover: z.string().optional(), // article links: an image shown as the article's cover in Publications
    pages: z
      .array(z.object({ page: z.number().int().min(1), description: z.string().optional(), text: z.string().optional() }))
      .optional(),
  }),
  transform: (doc, { skip }) => {
    if (doc.status === 'Draft' && !PREVIEW) return skip('draft')
    return { ...doc, slug: doc._meta.path, kind: doc.kind ?? 'Book' }
  },
})

const site = defineSingleton({
  name: 'site',
  filePath: './content/site.yml',
  parser: 'yaml',
  schema: z.object({
    site_title: z.string(),
    name: z.string(),
    home_intro: z.string(),
    home_byline: z.string().optional(),
    areas_of_focus: z.array(z.object({ label: z.string(), category: z.string().optional() })),
    projects_intro: z.string().optional(),
    publications_intro: z.string().optional(),
    cv: z.string().optional(),
    availability: z.string().optional(),
    clock: z.object({ show: z.boolean().optional(), city: z.string(), time_zone: z.string(), line: z.string().optional(), weather: z.boolean().optional(), latitude: z.number().optional(), longitude: z.number().optional() }).optional(),
    email: z.string(),
    instagram: z.string().optional(),
    linkedin: z.string().optional(),
    credit_name: z.string().optional(),
    credit_url: z.string().optional(),
  }),
})

// Desktop homepage (desktop-redesign): one image file per Dock slot, so each icon can be replaced on its own.
// Photos window albums, in the order the window lists them (also in public/admin/config.yml and src/lib/desktop.ts).
const PHOTO_ALBUMS = ['INTI Subang', 'Sheffield Hallam University'] as const
// Bin of References & Ideas (the Bin's window): other people's work Zafran admires (Zafran, 6 Dec 2026). Same list as src/lib/desktop.ts.
// Each value is "<category>: <type>", so a reference's type always belongs to its category.
const REFERENCE_TYPES = ['Music: Album artwork', 'Music: Music videos', 'Music: Visual eras', 'Fashion: Campaigns', 'Fashion: Editorials', 'Fashion: Styling', 'Photography: Composition', 'Photography: Lighting', 'Photography: Visual storytelling', 'Design: Typography', 'Design: Layouts', 'Design: Visual identities', 'Culture: Films', 'Culture: Art', 'Culture: Publications', 'Other: Interesting creative ideas', 'Other: Miscellaneous references and inspiration'] as const
// An Apple Music playlist link (share link or embed link). Same pattern as src/components/desktop/music.tsx.
const APPLE_MUSIC_PLAYLIST = /^https:\/\/(embed\.)?music\.apple\.com\/[a-z]{2}\/playlist\/[^/?#]+\/pl\.[A-Za-z0-9.-]+\/?(\?[^#]*)?$/
const dockOpens = z.enum(['publications', 'all-projects', 'cv', 'error', 'about', 'calendar', 'stickies', 'photos', 'contact', 'music'])
const dockImage = z.string().refine((v) => v === '' || v.startsWith('/media/'), 'must be an image in /media/').nullable().optional()
const desktop = defineSingleton({
  name: 'desktop',
  filePath: './content/desktop.yml',
  parser: 'yaml',
  schema: z.object({
    dock: z.array(z.object({ key: z.string(), label: z.string().min(1).max(24), opens: dockOpens, group: z.number().int().min(1), icon: dockImage })).max(12),
    // The Bin has its own section in the editor (its full and empty images are only ever the Bin's).
    bin: z.object({ label: z.string().min(1).max(24).optional(), icon_full: dockImage, icon_empty: dockImage }).optional(),
    // Desktop icons for the Publications and Photos folders. Empty: the same image as that app's Dock icon.
    publications_icon: dockImage,
    photos_icon: dockImage,
    folder_icon: z.string().optional(), // retired: one shared image for both folders
    document_icon: z.string().startsWith('/media/'),
    wallpaper: z.object({ desktop: z.string().startsWith('/media/'), phone: z.string().startsWith('/media/'), alt: z.string().optional() }),
    // Photos window: an archive of visual material from Zafran's work, grouped into albums (Zafran, 6 Dec 17:54).
    photos: z
      .array(
        z.object({
          image: z.string(),
          alt: z.string(),
          title: z.string().optional(),
          album: z.enum(PHOTO_ALBUMS).optional(),
          year: z.union([z.string(), z.number()]).optional(),
          month: z.enum(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']).optional(),
          project: z.string().optional(),
          credit: z.string().optional(),
        }),
      )
      .optional(),
    interests: z.array(z.string()).optional(),
    error: z.object({ title: z.string(), text: z.string(), button: z.string() }),
    // References (opened from the Bin in the Dock): images of other people's work, each credited.
    references: z
      .array(
        z.object({
          image: z.string().startsWith('/media/'),
          alt: z.string().min(1),
          title: z.string().min(1).max(80),
          type: z.enum(REFERENCE_TYPES),
          by: z.string().min(1).max(80),
          year: z.union([z.string(), z.number()]).optional(),
          note: z.string().max(300).optional(),
          link: z.string().url().optional(),
        }),
      )
      .optional(),
    // No longer used (the Bin became References, 6 Dec 2026); still accepted so older saves keep building.
    bin_text: z.string().optional(),
    bin_items: z.array(z.string()).optional(),
    // Music window (Zafran, 11 Dec 2026): Apple's free official playlist player inside a Music-style window.
    // playlist is the playlist's Apple Music share link; left empty, the Music icon is left out of the live Dock.
    music: z
      .object({
        playlist: z.union([z.literal(''), z.string().regex(APPLE_MUSIC_PLAYLIST, 'must be an Apple Music playlist link, such as https://music.apple.com/gb/playlist/on-repeat/pl.u-...')]).optional(),
        // The playlist's cover, shown before the player loads (the site cannot read it from Apple without loading Apple's player).
        cover: z.string().refine((v) => v === '' || v.startsWith('/media/'), 'must be an image in /media/').nullable().optional(),
        title: z.string().max(60).optional(),
        line: z.string().max(120).optional(),
        artists: z.array(z.string().max(60)).max(12).optional(),
        theme: z.enum(['light', 'dark']).optional(),
      })
      .optional(),
    contact: z
      .object({ descriptor: z.string().max(60).optional(), email_icon: z.string().startsWith('/media/').optional(), instagram_icon: z.string().startsWith('/media/').optional(), linkedin_icon: z.string().startsWith('/media/').optional(), photo: z.string().startsWith('/media/').optional() })
      .optional(),
  }),
})

// Recruiter Spotlight (Zafran, 19 Dec 2026): the words recruiters search for and the portfolio words that
// match them. It links words to words only; the evidence always comes from the projects and About.
const term = z.object({ term: z.string().min(1).max(40), also: z.array(z.string()).optional(), words: z.array(z.string()).min(1), related: z.array(z.string()).optional() })
const spotlight = defineSingleton({
  name: 'spotlight',
  filePath: './content/spotlight.yml',
  parser: 'yaml',
  schema: z.object({ dock: z.object({ label: z.string().min(1).max(24), icon: z.string().startsWith('/media/') }).optional(), suggestions: z.array(z.string()).max(12).optional(), terms: z.array(term) }),
})

export default defineConfig({
  content: [projects, categories, about, site, publications, desktop, spotlight],
})
