import type { ReactNode } from 'react'
import CategoryIndex from '#/components/category-index'
import { Media } from '#/components/media'
import { PaperClip } from '#/components/paper-clip'
import { ProjectBands } from '#/components/project-band'
import { Rich } from '#/components/rich'
import { aboutWords, categoryWords, projectsWords, type ListingWords } from '#/lib/page-words'
import { projects, projectsIn } from '#/lib/site'
import { designProps, type Design } from './design'
import { useElement, type Elements } from './elements'

// The parts of the About, Projects and category pages, as sections. The website draws them in their
// standard order, or in the order of a layout saved in content/layouts. Each one renders exactly the
// markup the page always had.

type BlockProps = { design?: Design; elements?: Elements }
// designProps and el both give a class: merge them so neither is lost.
const merge = (a: { className?: string; style?: object }, b: { className?: string; style?: object }) => ({ ...a, ...b, className: [a.className, b.className].filter(Boolean).join(' ') || undefined, style: a.style || b.style ? { ...a.style, ...b.style } : undefined })

// ---- About

export const ABOUT_SECTIONS = ['AboutHero', 'AboutIntro', 'AboutSkills', 'AboutEducation', 'AboutExperience'] as const

export function AboutFrame({ children }: { children: ReactNode }) {
  return <main id="main" className="about">{children}</main>
}

// The label column (number and heading) sits beside the content, with its cap height
// aligned to the first line of content, as approved on the Clay About board.
function Section({ n, title, children, design, heading }: { n: string; title: string; children: ReactNode; design?: Design; heading: object }) {
  return (
    <section aria-label={title} {...designProps(design, 'ix-sec')}>
      <div className="ix-label">
        <span className="lab">{n}</span>
        <h2 {...merge({ className: 'c' }, heading)}>{title}</h2>
      </div>
      <div className="ix-body">{children}</div>
    </section>
  )
}

function EduRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="edu-row"><span className="edu-key">{label}</span><span className="edu-val">{children}</span></div>
}

export function AboutHero({ design, elements }: BlockProps) {
  const w = aboutWords()
  const el = useElement(elements)
  return (
    <>
      <section {...designProps(design, 'about-hero')}>
        <span {...el('kicker', { className: 'about-kicker' })}>{w.labels.kicker}</span>
        <div className="about-title-clip"><h1 className="c">About <br className="m-only" />me</h1></div>
        <figure {...merge({ className: 'about-portrait' }, el('portrait'))}>
          {w.portrait?.image ? (
            <div className="about-photo">
              <PaperClip layer="back" />
              <Media img={w.portrait} ratio="4/5" sizes="(max-width: 899px) 140px, 20vw" />
              <PaperClip layer="front" />
            </div>
          ) : (
            <Media img={w.portrait} ratio="4/5" label="Needed: portrait photograph" sizes="(max-width: 899px) 140px, 20vw" />
          )}
          <figcaption className="d-only"><b>{w.name}</b><span {...el('caption')}>{w.portrait_caption}</span></figcaption>
        </figure>
      </section>
      <div className="about-caption m-only"><b>{w.name}</b><span {...el('caption')}>{w.portrait_caption}</span></div>
    </>
  )
}

export function AboutIntro({ design, elements }: BlockProps) {
  const w = aboutWords()
  const el = useElement(elements)
  return (
    <>
    <section aria-label="Intro" {...designProps(design, 'ix-sec')}>
      <div className="ix-label"><span className="lab">01</span><h2 {...el('intro-heading', { className: 'c' })}>{w.labels.intro}</h2></div>
      <div className="ix-body ix-body-intro">
        <p {...el('intro', { className: 'about-statement' })}><Rich text={w.intro} highlight /></p>
        {w.intro_more && <p {...el('intro-more', { className: 'about-more' })}><Rich text={w.intro_more} /></p>}
      </div>
    </section>
    {w.languages?.length ? (
      <Section n="02" title={w.labels.languages} heading={el('languages-heading')}>
        <p className="about-languages">{w.languages.map((l, i) => <span key={i}>{i > 0 && <br />}<span {...el(`language-${i}`)}>{l}</span></span>)}</p>
      </Section>
    ) : null}
    </>
  )
}

export function AboutSkills({ design, elements }: BlockProps) {
  const w = aboutWords()
  const el = useElement(elements)
  if (!w.skills?.length) return null
  return (
    <Section n="03" title={w.labels.skills} design={design} heading={el('skills-heading')}>
      {w.skills.map((s, i) => (
        <div key={i} className="ix-row ix-row-plain">
          <b {...el(`skill-${i}`, { className: 'c ix-row-title' })}>{s.title}</b>
          <span {...el(`skill-note-${i}`, { className: 'ix-row-note' })}><Rich text={s.text} /></span>
        </div>
      ))}
    </Section>
  )
}

export function AboutEducation({ design, elements }: BlockProps) {
  const w = aboutWords()
  const el = useElement(elements)
  const edu = w.education ?? []
  if (!edu.length) return null
  return (
    <Section n="04" title={w.labels.education} design={design} heading={el('education-heading')}>
      {edu.map((e, k) => (
        <div key={k} className="edu">
          {e.qualification && <EduRow label="Qualification"><b {...el(`edu-qualification-${k}`, { className: 'w600' })}>{e.qualification}</b></EduRow>}
          {e.course && <EduRow label="Course"><span {...el(`edu-course-${k}`)}>{e.course}</span></EduRow>}
          {e.institution && <EduRow label="Institution"><b {...el(`edu-institution-${k}`, { className: 'w600 terra' })}>{e.institution}</b></EduRow>}
          {e.years && <EduRow label="Years"><span {...el(`edu-years-${k}`, { className: 'terra' })}>{e.years}</span></EduRow>}
          {e.result && (
            <div className="edu-row edu-last">
              <span className="edu-key">Grade</span>
              <span className="edu-val"><span {...el(`edu-result-${k}`)}><Rich text={`**${e.result}**`} highlight /></span></span>
              {e.note && <p {...el(`edu-note-${k}`, { className: 'edu-note' })}><Rich text={e.note} /></p>}
            </div>
          )}
        </div>
      ))}
    </Section>
  )
}

export function AboutExperience({ design, elements }: BlockProps) {
  const w = aboutWords()
  const el = useElement(elements)
  if (!w.experience?.length) return null
  return (
    <Section n="05" title={w.labels.experience} design={design} heading={el('experience-heading')}>
      {w.experience.map((x, i) => (
        <div key={i} className="ix-row">
          <span {...el(`role-years-${i}`, { className: 'lab' })}>{x.years}</span>
          <b {...el(`role-${i}`, { className: 'c ix-row-title ix-row-title-exp' })}>{x.role}</b>
          <span className="ix-row-note">
            {x.organisation && <b {...el(`role-org-${i}`, { className: 'w600 terra' })}>{x.organisation}</b>}
            {x.organisation && x.note && <br />}
            {x.note && <span {...el(`role-note-${i}`)}><Rich text={x.note} /></span>}
          </span>
        </div>
      ))}
    </Section>
  )
}

// ---- Projects and category pages

export const LISTING_SECTIONS = ['ListingHead', 'ListingBands'] as const

export function ListingFrame({ category, children }: { category?: string; children: ReactNode }) {
  return <main id="main" className={category ? 'listing listing-cat' : 'listing'}>{children}</main>
}

export function ListingHead({ design, elements, category }: BlockProps & { category?: string }) {
  const w: ListingWords = category ? categoryWords(category) : projectsWords()
  const el = useElement(elements)
  return (
    <section {...designProps(design, 'listing-head')}>
      {category && <span className="lab cat-count">{w.labels?.category ?? 'Category'} · {w.count} {w.count === 1 ? 'project' : 'projects'}</span>}
      {/* A category's title is its name, which is shared with every page that shows it. */}
      <h1 {...el('title', { className: category ? 'c listing-title cat-title' : 'c listing-title' })}>{w.title}</h1>
      {w.intro && <p {...el('intro', { className: 'listing-intro' })}><Rich text={w.intro} /></p>}
      <CategoryIndex current={category ?? 'all'} />
    </section>
  )
}

export function ListingBands({ category }: BlockProps & { category?: string }) {
  return category ? <ProjectBands items={projectsIn(category)} /> : <ProjectBands items={projects} all />
}
