import { useEffect } from 'react';

// What rises into view as the page scrolls. Groups of siblings are staggered.
const REVEAL = [
  '.section__head',
  '.split__copy',
  '.drawer',
  '.studio',
  '.shelf__item',
  '.pinned__note',
  '.keys',
  '.vault__item',
  '.faq__intro',
  '.faq__item',
  '.cta__inner > *',
  '.hero__visual',
].join(',');

const SPOT = '.vault__item, .drawer__sheet, .keys li, .faq__item';

/** Scroll reveals, a pointer-following desk and spotlights for the homepage. */
export function useLandingMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const cleanups = [];

    // Reveal on scroll
    if (!reduce && 'IntersectionObserver' in window) {
      const items = Array.from(root.querySelectorAll(REVEAL));
      items.forEach((el) => {
        const siblings = Array.from(el.parentElement?.children || []).filter((c) => c.matches(REVEAL));
        el.style.setProperty('--ri', String(Math.min(siblings.indexOf(el), 6)));
        el.classList.add('reveal');
      });
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('is-in');
              io.unobserve(e.target);
            }
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
      );
      items.forEach((el) => io.observe(el));
      cleanups.push(() => {
        io.disconnect();
        items.forEach((el) => el.classList.remove('reveal', 'is-in'));
      });
    }

    // Spotlight cards follow the pointer
    root.querySelectorAll(SPOT).forEach((el) => el.classList.add('spot'));
    let frame = 0;
    const onMove = (e) => {
      const spot = e.target.closest?.('.spot');
      const hero = e.target.closest?.('.hero');
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (spot) {
          const r = spot.getBoundingClientRect();
          spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
          spot.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
        if (hero && !reduce) {
          const r = hero.getBoundingClientRect();
          hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        }
      });
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    cleanups.push(() => root.removeEventListener('pointermove', onMove));

    // The nav pill tightens once the page scrolls
    const nav = root.querySelector('.lnav');
    const onScroll = () => nav?.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener('scroll', onScroll));

    // A highlight pill slides under the nav link you point at, and rests on the section you are reading
    const links = root.querySelector('.lnav__links');
    if (links) {
      const anchors = Array.from(links.querySelectorAll('a'));
      let active = null;
      const place = (a) => {
        if (!a) {
          links.style.setProperty('--po', '0');
          return;
        }
        links.style.setProperty('--px', `${a.offsetLeft}px`);
        links.style.setProperty('--pw', `${a.offsetWidth}px`);
        links.style.setProperty('--po', '1');
      };
      const over = (e) => {
        const a = e.target.closest('a');
        if (a) place(a);
      };
      const leave = () => place(active);
      links.addEventListener('pointerover', over);
      links.addEventListener('pointerleave', leave);
      cleanups.push(() => {
        links.removeEventListener('pointerover', over);
        links.removeEventListener('pointerleave', leave);
      });

      const sections = anchors
        .map((a) => [a, root.querySelector(a.getAttribute('href'))])
        .filter(([, sec]) => sec);
      if ('IntersectionObserver' in window && sections.length) {
        const spy = new IntersectionObserver(
          (entries) => {
            entries.forEach((e) => {
              const pair = sections.find(([, sec]) => sec === e.target);
              if (!pair) return;
              if (e.isIntersecting) active = pair[0];
              else if (active === pair[0]) active = null;
            });
            anchors.forEach((a) => a.classList.toggle('is-active', a === active));
            if (!links.matches(':hover')) place(active);
          },
          { rootMargin: '-45% 0px -50% 0px' }
        );
        sections.forEach(([, sec]) => spy.observe(sec));
        cleanups.push(() => spy.disconnect());
      }
    }

    return () => {
      cancelAnimationFrame(frame);
      cleanups.forEach((fn) => fn());
    };
  }, [rootRef]);
}
