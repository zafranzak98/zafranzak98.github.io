import { withOwnWords } from './page-layouts'
import { about, categoryBySlug, projectsIn, site } from './site'

// The words each page shows, gathered in one object per page, with any words saved in the page's
// layout (content/layouts). Fixed wording that is not yet stored in a content file has its standard
// text here.

export const aboutWords = () => withOwnWords('about', { ...about, name: site.name, labels: { kicker: 'About', intro: 'Intro', skills: 'Skills', education: 'Education', experience: 'Experience', languages: 'Languages' } })

export const projectsWords = () => withOwnWords('projects', { title: 'Projects', intro: site.projects_intro ?? '' })
export const categoryWords = (slug: string) => {
  const c = categoryBySlug(slug)
  return withOwnWords(`category:${slug}`, { slug, title: c?.name ?? slug, intro: c?.intro ?? '', count: projectsIn(slug).length, labels: { category: 'Category' } })
}
export type ListingWords = { slug?: string; title: string; intro: string; count?: number; labels?: { category: string } }
