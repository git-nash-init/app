import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/** Drives a drawn car across its lane as `trigger` scrolls in. The wheels turn exactly as far as it travels. */
export function driveAway(selector, trigger) {
  const car = document.querySelector(selector);
  if (!car || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wheels = car.querySelectorAll('.wheel');
  const place = (x) => {
    gsap.set(car, { x });
    // Wheel radius is 27 of the drawing's 300 units.
    gsap.set(wheels, { rotation: (x / (car.clientWidth * (27 / 300))) * (180 / Math.PI), transformOrigin: '50% 50%' });
  };
  const run = { k: 0 };
  gsap.to(run, {
    k: 1,
    ease: 'none',
    scrollTrigger: { trigger, start: 'top bottom', end: 'bottom bottom', scrub: 0.7 },
    onUpdate: () => place(-car.clientWidth + run.k * (car.parentElement.clientWidth * 0.62 + car.clientWidth * 0.6)),
  });
  place(-car.clientWidth);
}
