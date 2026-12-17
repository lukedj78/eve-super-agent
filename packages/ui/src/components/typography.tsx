import type { ComponentProps } from 'react'
import { cn } from '@eve-super-agent/ui/lib/cn'

type TypesetPreset = 'docs' | 'chat' | 'reading' | 'compact' | 'large'

// Every rule reaches plain elements from the root and weighs one class, like shadcn's `typeset`: a class on an
// element of a page stylesheet still wins. Each stops at anything inside .not-typeset or [data-not-typeset]. A
// first child has no top margin, so the rules that set one leave first children out instead of losing to it.
const typeset = [
  'typeset [--typeset-gap:1.25em] [--typeset-body:var(--text-body)] [--typeset-leading:var(--leading-body)] text-foreground [font-size:var(--typeset-body)] [line-height:var(--typeset-leading)] wrap-break-word',
  '[&_:where(h1,h2,h3,h4):not(:where(:first-child)):not(:where(.not-typeset,[data-not-typeset])_*)]:mt-[calc(var(--typeset-gap)*1.6)] [&_:where(h1,h2,h3,h4):not(:where(.not-typeset,[data-not-typeset])_*)]:mx-0 [&_:where(h1,h2,h3,h4):not(:where(.not-typeset,[data-not-typeset])_*)]:mb-[calc(var(--typeset-gap)*0.6)]',
  '[&_:where(h1,h2,h3,h4):not(:where(.not-typeset,[data-not-typeset])_*)]:text-foreground [&_:where(h1,h2,h3,h4):not(:where(.not-typeset,[data-not-typeset])_*)]:scroll-mt-20 [&_:where(h1,h2,h3,h4):not(:where(.not-typeset,[data-not-typeset])_*)]:text-balance',
  '[&_:where(h1):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-weight:var(--font-weight-heading)] [&_:where(h1):not(:where(.not-typeset,[data-not-typeset])_*)]:[line-height:var(--leading-heading)] [&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-weight:var(--font-weight-heading-sm)] [&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:[line-height:var(--leading-heading-sm)] [&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:[letter-spacing:var(--tracking-heading-sm)]',
  '[&_:where(h3):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-weight:var(--font-weight-subheading)] [&_:where(h3):not(:where(.not-typeset,[data-not-typeset])_*)]:[line-height:var(--leading-subheading)] [&_:where(h3):not(:where(.not-typeset,[data-not-typeset])_*)]:[letter-spacing:var(--tracking-subheading)] [&_:where(h4):not(:where(.not-typeset,[data-not-typeset])_*)]:font-label [&_:where(h4):not(:where(.not-typeset,[data-not-typeset])_*)]:leading-[1.2]',
  '[&_:where(h1):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-family:var(--font-display)] [&_:where(h1):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--text-heading)] [&_:where(h1):not(:where(.not-typeset,[data-not-typeset])_*)]:[letter-spacing:var(--tracking-heading)]',
  '[&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:pb-[0.3em] [&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:[border-bottom:1px_solid_var(--border-muted)] [&_:where(h2):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--text-heading-sm)]',
  '[&_:where(h3):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--text-subheading)] [&_:where(h4):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--typeset-body)]',
  '[&_:where(p,ul,ol,blockquote,pre,table,figure):not(:where(.not-typeset,[data-not-typeset])_*)]:[margin:0_0_var(--typeset-gap)] [&_:where(:first-child):not(:where(.not-typeset,[data-not-typeset])_*)]:mt-0',
  '[&_:where(a):not(:where(.not-typeset,[data-not-typeset])_*)]:text-(--link) [&_:where(a):not(:where(.not-typeset,[data-not-typeset])_*)]:[text-decoration:underline] [&_:where(a):not(:where(.not-typeset,[data-not-typeset])_*)]:underline-offset-[0.2em]',
  '[&_:where(strong,b):not(:where(.not-typeset,[data-not-typeset])_*)]:font-label [&_:where(ul,ol):not(:where(.not-typeset,[data-not-typeset])_*)]:ps-[1.5em]',
  '[&_:where(li):not(:where(:first-child)):not(:where(.not-typeset,[data-not-typeset])_*)]:mt-[0.4em] [&_:where(li)::marker]:text-muted-foreground',
  '[&_:where(blockquote):not(:where(.not-typeset,[data-not-typeset])_*)]:ps-[1em] [&_:where(blockquote):not(:where(.not-typeset,[data-not-typeset])_*)]:[border-inline-start:2px_solid_var(--border)] [&_:where(blockquote):not(:where(.not-typeset,[data-not-typeset])_*)]:text-muted-foreground [&_:where(blockquote):not(:where(.not-typeset,[data-not-typeset])_*)]:italic',
  '[&_:where(code):not(:where(pre_*,.not-typeset_*,[data-not-typeset]_*))]:[padding:0.15em_0.35em] [&_:where(code):not(:where(pre_*,.not-typeset_*,[data-not-typeset]_*))]:rounded-(--radius-sm) [&_:where(code):not(:where(pre_*,.not-typeset_*,[data-not-typeset]_*))]:[background:var(--accent)] [&_:where(code):not(:where(pre_*,.not-typeset_*,[data-not-typeset]_*))]:[font-family:var(--font-mono)] [&_:where(code):not(:where(pre_*,.not-typeset_*,[data-not-typeset]_*))]:[font-size:0.875em]',
  '[&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:p-(--space-16) [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:overflow-x-auto [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:[border:1px_solid_var(--border-muted)] [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:rounded-(--radius-sm) [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:[background:var(--card)] [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-family:var(--font-mono)] [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--text-sm)] [&_:where(pre):not(:where(.not-typeset,[data-not-typeset])_*)]:leading-[1.6]',
  '[&_:where(hr):not(:where(:first-child)):not(:where(.not-typeset,[data-not-typeset])_*)]:mt-[calc(var(--typeset-gap)*2)] [&_:where(hr):not(:where(.not-typeset,[data-not-typeset])_*)]:mx-0 [&_:where(hr):not(:where(.not-typeset,[data-not-typeset])_*)]:mb-[calc(var(--typeset-gap)*2)] [&_:where(hr):not(:where(.not-typeset,[data-not-typeset])_*)]:[border-width:1px_0_0] [&_:where(hr):not(:where(.not-typeset,[data-not-typeset])_*)]:[border-style:solid_none_none] [&_:where(hr):not(:where(.not-typeset,[data-not-typeset])_*)]:[border-color:var(--border-muted)]',
  '[&_:where(table):not(:where(.not-typeset,[data-not-typeset])_*)]:w-full [&_:where(table):not(:where(.not-typeset,[data-not-typeset])_*)]:border-collapse [&_:where(table):not(:where(.not-typeset,[data-not-typeset])_*)]:[font-size:var(--text-sm)]',
  '[&_:where(th,td):not(:where(.not-typeset,[data-not-typeset])_*)]:[padding:0.5em_0.75em] [&_:where(th,td):not(:where(.not-typeset,[data-not-typeset])_*)]:[border:1px_solid_var(--border-muted)] [&_:where(th,td):not(:where(.not-typeset,[data-not-typeset])_*)]:text-start [&_:where(th):not(:where(.not-typeset,[data-not-typeset])_*)]:font-label',
  '[&_:where(tr:nth-child(even)_td):not(:where(.not-typeset,[data-not-typeset])_*)]:[background:var(--accent)] [&_:where(img,video):not(:where(.not-typeset,[data-not-typeset])_*)]:max-w-full [&_:where(img,video):not(:where(.not-typeset,[data-not-typeset])_*)]:h-auto [&_:where(img,video):not(:where(.not-typeset,[data-not-typeset])_*)]:rounded-(--radius-sm)',
].join(' ')

const presets: Record<TypesetPreset, string> = {
  docs: 'typeset-docs max-w-[72ch]',
  reading: 'typeset-reading [--typeset-body:var(--text-subheading)] [--typeset-leading:1.7] max-w-[65ch]',
  chat: 'typeset-chat [--typeset-gap:0.75em] [--typeset-body:var(--text-sm)]',
  compact: 'typeset-compact [--typeset-gap:0.75em] [--typeset-leading:1.45]',
  large: 'typeset-large [--typeset-body:var(--text-subheading)]',
}

// Wide tables and code scroll sideways instead of stretching the page.
const scrolling = 'typeset-scroll [&_:where(table):not(:where(.not-typeset,[data-not-typeset])_*)]:block [&_:where(table):not(:where(.not-typeset,[data-not-typeset])_*)]:overflow-x-auto'

/**
 * Styles plain HTML inside it: headings, paragraphs, lists, quotes, code and tables, like shadcn's `typeset` class.
 * Mark a part `not-typeset` or `data-not-typeset` to leave it alone.
 */
function Typeset({
  preset,
  scroll,
  className,
  ...props
}: ComponentProps<'div'> & { preset?: TypesetPreset; scroll?: boolean }) {
  return <div data-slot="typeset" className={cn(typeset, preset && presets[preset], scroll && scrolling, className)} {...props} />
}

/**
 * A drop cap three lines deep, for a paragraph's first letter: the capital runs from the first line's cap height to
 * the third line's baseline, in the body face at the heading weight. Screen readers read the letter in its place.
 * The sizes assume capitals about 0.727 of the face's size (Inter's); a face with others sets --typeset-cap.
 */
function TypesetDropCap({ className, children, ...props }: ComponentProps<'span'>) {
  return (
    <>
      <span
        aria-hidden="true"
        data-slot="typeset-drop-cap"
        className={cn(
          '[--typeset-cap:0.727] float-start me-[0.5em] mt-[calc((var(--typeset-leading)-var(--typeset-cap))/2*1em)]',
          className,
        )}
        {...props}
      >
        <span className="block font-sans font-heading text-[calc((var(--typeset-leading)*2+var(--typeset-cap))/var(--typeset-cap)*1em)] leading-(--typeset-cap)">
          {children}
        </span>
      </span>
      <span className="sr-only">{children}</span>
    </>
  )
}

export { Typeset, TypesetDropCap }
export type { TypesetPreset }
