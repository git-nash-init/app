import gsap from 'gsap';

// The written pages: the scene settles into place once, then leaves you to read.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap.from('.art svg', { scale: 1.12, yPercent: 4, transformOrigin: '50% 100%', duration: 1.3, ease: 'power3.out' });
  gsap.from('h1', { y: 40, opacity: 0, duration: 0.7, ease: 'power3.out', delay: 0.15 });
}
