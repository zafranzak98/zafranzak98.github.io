// Recruiter Spotlight's Dock item (name and icon from content/spotlight.yml). Kept apart from
// src/lib/spotlight.ts so the desktop can draw the Dock without loading the search itself.
import { spotlight } from '../../.content-collections/generated'

export const spotlightDock = { label: spotlight.dock?.label ?? 'Spotlight', icon: spotlight.dock?.icon ?? '/media/desktop/dock/spotlight.webp' }
