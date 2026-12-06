import { Fragment, createContext, useContext, useEffect, useRef } from 'react'
import { Editing } from '#/layout/elements'
import { PageLink } from '#/components/page-link'
import { categories, projects } from '#/lib/site'

// Category filter set as a running headline: All, then every category that has projects.
// The router marks the current page's link with aria-current, which the CSS colours terracotta;
// on a case study its category stays marked because the case study sits under that category's path.
// current: the category to mark where there is no router (the design editor).
// In the design editor each name can be selected and retyped; the names being edited arrive here.
export const CategoryNames = createContext<Record<string, string>>({})
export default function CategoryIndex({ current }: { current?: string }) {
  const editing = useContext(Editing)
  const renamed = useContext(CategoryNames)
  const used = new Set(projects.map((p) => p.category))
  // Each name carries a small count of its projects; screen readers hear "(3 projects)".
  const count = (slug?: string) => projects.filter((p) => !slug || p.category === slug).length
  const items = [
    { key: 'all', name: 'All', n: count() },
    ...categories.filter((c) => used.has(c.slug)).map((c) => ({ key: c.slug, name: c.name, n: count(c.slug) })),
  ]
  // Where the names don't fit and the strip scrolls sideways (phones), bring the current category into
  // view and mark the strip so its edge fades, a hint that more names are there.
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current
    if (!el) return
    const fit = () => {
      const scrolls = el.scrollWidth > el.clientWidth + 1
      el.toggleAttribute('data-scrolls', scrolls)
      const on = el.querySelector<HTMLElement>('[aria-current="page"]')
      if (scrolls && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
    }
    const end = () => el.toggleAttribute('data-end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)
    fit(); end()
    const ro = new ResizeObserver(() => { fit(); end() })
    ro.observe(el)
    el.addEventListener('scroll', end, { passive: true })
    return () => { ro.disconnect(); el.removeEventListener('scroll', end) }
  }, [current])
  return (
    <nav ref={nav} aria-label="Filter by category" className="cat-index c">
      {items.map((item, i) => (
        <Fragment key={item.key}>
          {i > 0 && <><span className="cat-index-sep" aria-hidden="true">/</span><wbr /></>}
          <PageLink to={item.key === 'all' ? '/projects/' : `/projects/${item.key}/`} exact={item.key === 'all'} current={item.key === current}>
            {editing && item.key !== 'all' ? <span data-el={`cat-${item.key}`} data-edit={`category:${item.key}`} data-shared="">{renamed[item.key] ?? item.name}</span> : item.name}
            <sup className="cat-n"><span className="visually-hidden"> (</span>{item.n}<span className="visually-hidden"> {item.n === 1 ? 'project' : 'projects'})</span></sup>
          </PageLink>
        </Fragment>
      ))}
    </nav>
  )
}
