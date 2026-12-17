import { NavLink } from 'react-router-dom'

const TABS = [['/explore', 'Explore'], ['/feed', 'For you']]

/**
 * The two ways to discover properties, side by side like the top of a video
 * app: "Explore" (search and filters) and "For you" (the video feed). The
 * active one is in strong text with a short coral bar under it; the other is
 * muted. Changing tab changes the page at once, without reloading.
 *
 * `overlay` is the version drawn over the video of the feed (white text);
 * the default follows the light or dark theme of the page.
 */
export default function DiscoverTabs({ overlay = false, className = '' }) {
  return (
    <nav aria-label="Discover" className={`flex items-end gap-6 ${className}`}>
      {TABS.map(([to, label]) => (
        <NavLink key={to} to={to} end
          className={({ isActive }) => `group relative grid min-h-11 place-items-center px-1 text-[17px] whitespace-nowrap font-bold tracking-tight transition-colors duration-150 ${
            overlay
              ? `[text-shadow:0_1px_3px_rgb(0_0_0/0.45)] ${isActive ? 'text-white' : 'text-white/65 hover:text-white/90'}`
              : isActive ? 'text-ink' : 'text-muted hover:text-ink'
          }`}>
          {({ isActive }) => (
            <>
              {label}
              <span aria-hidden="true"
                className={`absolute bottom-1 left-1/2 h-[3px] w-7 -translate-x-1/2 rounded-full bg-coral transition-transform duration-200 ease-out ${isActive ? 'tab-bar scale-x-100' : 'scale-x-0'}`} />
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
