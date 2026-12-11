import { Media } from '#/components/media'
import { Rich } from '#/components/rich'

type Post = { image: string; alt?: string; label?: string; title?: string; url: string }
type Props = { username: string; intro?: string; posts?: Post[] }

// Selected posts from the project's Instagram account. The pictures are copies of the posts kept on
// this site (no Instagram code or tracking), each linking to its post on Instagram, where the
// captions and credits are. Square tiles: a picture of another shape is shown whole, never cropped.
export default function InstagramArchive({ username, intro, posts = [] }: Props) {
  const profile = `https://www.instagram.com/${username}/`
  return (
    <div className="ig-archive">
      <span className="lab">From the archive · Instagram</span>
      {intro && <p className="ig-intro"><Rich text={intro} /></p>}
      {posts.length > 0 && (
        <ul className="ig-grid">
          {posts.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noreferrer" aria-label={`${[p.label, p.title].filter(Boolean).join(': ') || 'Post'} on Instagram (opens in a new tab)`}>
                <span className="ig-tile"><Media img={{ image: p.image, alt: p.alt }} ratio="1/1" sizes="(max-width: 899px) 50vw, 22vw" /></span>
                {p.label && <span className="ig-label">{p.label}</span>}
                {p.title && <span className="ig-title">{p.title}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      <a href={profile} target="_blank" rel="noreferrer" className="text-link ext-link">View the full archive and follow @{username} ↗</a>
    </div>
  )
}
