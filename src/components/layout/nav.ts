/** True when `href` is the page being shown, or a section that contains it ("/gallery" is active on "/gallery/…"). */
export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
