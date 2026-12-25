import { useRef, type RefObject } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
gsap.registerPlugin(useGSAP)
export { gsap, useGSAP }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Throws a copy of the product picture into the basket, in an arc like a tossed snack. */
export function toss(from: Element | null, to: Element | null) {
  if (!from || !to || calm()) return
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  if (!b.width) return
  const copy = from.cloneNode(true) as HTMLElement
  copy.setAttribute('aria-hidden', 'true')
  Object.assign(copy.style, {
    position: 'fixed',
    left: a.left + 'px',
    top: a.top + 'px',
    width: a.width + 'px',
    height: a.height + 'px',
    zIndex: '60',
    pointerEvents: 'none',
    background: 'none',
  })
  document.body.append(copy)
  const x = b.left + b.width / 2 - a.left - a.width / 2
  const y = b.top + Math.min(b.height / 2, 60) - a.top - a.height / 2
  gsap
    .timeline({ onComplete: () => copy.remove() })
    .to(copy, { x, duration: 0.55, ease: 'power1.in' }, 0)
    .to(copy, { y: Math.min(0, y) - 70, duration: 0.24, ease: 'power2.out' }, 0)
    .to(copy, { y, duration: 0.31, ease: 'power2.in' }, 0.24)
    .to(copy, { rotation: 300, scale: 0.35, duration: 0.55, ease: 'power1.in' }, 0)
    .fromTo(
      to,
      { scale: 1 },
      { scale: 1.035, duration: 0.09, yoyo: true, repeat: 1, clearProps: 'scale' },
      0.5,
    )
}

/** Numbers that count up to their value. */
export function Count({ value, show }: { value: number; show: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef(0)
  useGSAP(
    () => {
      if (calm() || !ref.current) return
      const state = { n: last.current }
      last.current = value
      gsap.to(state, {
        n: value,
        duration: 0.9,
        ease: 'power3.out',
        onUpdate: () => {
          if (ref.current) ref.current.textContent = show(Math.round(state.n))
        },
      })
    },
    { dependencies: [value] },
  )
  return <span ref={ref}>{show(value)}</span>
}

/** Children marked with data-in drop into place when the page opens. */
export function useArrival(scope: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(
    () => {
      if (calm() || !scope.current?.querySelector('[data-in]')) return
      gsap.from('[data-in]', {
        y: -26,
        rotation: (i) => (i % 2 ? 2.5 : -2.5),
        opacity: 0,
        duration: 0.55,
        ease: 'back.out(1.8)',
        stagger: 0.05,
        clearProps: 'all',
      })
    },
    { scope, dependencies: deps },
  )
}

const packs = ['#e63323', '#1c74bb', '#ffc21f', '#168552', '#e8590c', '#7a3fa0']

/** A row of cloth scallops, the edge of a warung awning. */
export function Awning({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={'awning ' + className} />
}

/** The front of a warung: its painted sign, and strings of sachets that swing when touched. */
export function Storefront({ name, line }: { name: string; line: string }) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (calm()) return
      gsap.from('.sign', { yPercent: -130, duration: 0.9, ease: 'bounce.out' })
      gsap.from('.string', {
        scaleY: 0,
        transformOrigin: 'top',
        duration: 0.7,
        ease: 'back.out(1.6)',
        stagger: 0.06,
        delay: 0.4,
      })
      gsap.utils.toArray<HTMLElement>('.string').forEach((string, i) => {
        gsap.fromTo(
          string,
          { rotation: -2 - (i % 3) },
          {
            rotation: 2 + (i % 2) * 2,
            transformOrigin: 'top center',
            duration: 1.7 + (i % 4) * 0.35,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
          },
        )
      })
    },
    { scope: ref },
  )
  const swing = (e: React.PointerEvent<HTMLDivElement>) => {
    if (calm()) return
    const inner = e.currentTarget.firstElementChild
    gsap.killTweensOf(inner)
    gsap.fromTo(
      inner,
      { rotation: gsap.utils.clamp(-16, 16, e.movementX * 3 || 9) },
      { rotation: 0, transformOrigin: 'top center', duration: 2.2, ease: 'elastic.out(1.1,.22)' },
    )
  }
  return (
    <section ref={ref} className="splash">
      <Awning className="big" />
      <div className="strings" aria-hidden="true">
        {[5, 3, 6, 4, 7, 3, 5, 4, 6].map((count, i) => (
          <div key={i} className="string" onPointerEnter={swing}>
            <div>
              {Array.from({ length: count }, (_, k) => (
                <svg key={k} viewBox="0 0 44 52">
                  <path
                    d="M3 0H41V3L39 5 41 7V47L39 49 41 52H3L5 49 3 47V7L5 5 3 3Z"
                    fill={packs[i % packs.length]}
                  />
                  <path d="M3 17Q22 7 41 17V36Q22 26 3 36Z" fill="#fff" />
                  <circle cx="22" cy="23" r="6.5" fill={packs[(i + 2) % packs.length]} />
                </svg>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="sign">
        <h1>{name}</h1>
        <p>{line}</p>
      </div>
    </section>
  )
}
