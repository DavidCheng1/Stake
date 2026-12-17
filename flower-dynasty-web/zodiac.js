/* The Chinese zodiac wheel: turns once when the free spins begin; the animal at the top multiplies every win of that bonus. The result is never made here, it comes
   with the round (event "zodiac"). Its own part, so another game can use it: pictures in assets/zodiac (flower-dynasty/build_zodiac.py), look in zodiac.css.
     Zodiac.use({ animals: [[name, multiplier], ...12, Rat first], sound, text, wait, quick });
     await Zodiac.spin(k, plate);     k = 0..11; the animal then flies to the element "plate" and stays there until plate.hidden = true */
const Zodiac = (() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches, el = document.createElement("div"); let o; el.id = "zodiac"; el.hidden = true; document.body.append(el);
  const pic = k => `background-position:${k / 11 * 100}% 0`, plateHTML = k => `<i style="${pic(k)}"></i><b>×${o.animals[k][1]}</b>`, at = (deg, r) => { const a = deg * Math.PI / 180; return `left:${50 + Math.sin(a) * r}%;top:${50 - Math.cos(a) * r}%;rotate:${deg}deg`; };
  function use(options) {
    o = options; el.innerHTML = `<div class="zo-box"><i class="zo-rays"></i><div class="zo-wheel"><i class="zo-face"></i>${o.animals.map(([, x], i) => `<b class="zo-x${x > 3 ? " top" : ""}" style="${at(i * 30, 41.6)}">×${x}</b>`).join("")}</div><i class="zo-hub"></i><i class="zo-pin"></i><div class="zo-hit" hidden></div><div class="zo-text" aria-live="polite"></div></div>`;
  }
  async function spin(k, plate) {
    const $ = s => el.querySelector(s), wheel = $(".zo-wheel"), pin = $(".zo-pin"), hit = $(".zo-hit"), [name, x] = o.animals[k]; el.className = ""; el.hidden = false; hit.hidden = true; $(".zo-text").innerHTML = ""; wheel.style.transition = ""; wheel.style.transform = "";
    const rest = 360 * 5 - k * 30, end = rest + (Math.random() - .5) * 15; await o.wait(650); o.sound.duck?.(true);
    if (!RM) await new Promise(done => { // a quick start and a long, fading end; the pointer is pushed by every animal that passes
      let t = 0, last = 0, kick = 0, before = performance.now();
      (function turn(now) {
        t = Math.min(1, t + Math.max(0, now - before) / (o.quick() ? 900 : 5600)); before = now; const p = t < .08 ? t * t * 8.5 : 1 - (1 - .0544) * Math.pow(1 - (t - .08) / .92, 3.2), a = end * p, n = Math.floor(a / 30 + .5);
        if (n !== last) { last = n; kick = 1; o.sound.play("gem", .2, .85 + .5 * (1 - t)); } kick *= .86; wheel.style.transform = `rotate(${a}deg)`; pin.style.transform = `rotate(${-18 * kick}deg)`; t < 1 ? requestAnimationFrame(turn) : done();
      })(before);
    });
    wheel.style.transition = RM ? "" : "transform .45s cubic-bezier(.3, 1.6, .5, 1)"; wheel.style.transform = `rotate(${rest}deg)`; pin.style.transform = ""; await o.wait(420);
    hit.innerHTML = plateHTML(k); hit.hidden = false; $(".zo-text").innerHTML = `<strong>${o.text(name)}</strong><span>${o.text(`Every win of this bonus ×${x}`)}</span>`; el.classList.add("won"); o.sound.play("start", .9); if (x >= 5) o.sound.play("winbig", .8); await o.wait(x >= 5 ? 3200 : 2300);
    // the animal flies to its place beside the reels, the wheel fades
    plate.innerHTML = plateHTML(k); plate.hidden = false; const to = plate.getBoundingClientRect(), from = hit.getBoundingClientRect(); plate.style.visibility = "hidden"; el.classList.add("out");
    if (!RM) { o.sound.play("petal", .7); await hit.animate([{ transform: "none" }, { transform: `translate(${(to.x + to.width / 2 - from.x - from.width / 2) * .45}px, ${(to.y + to.height / 2 - from.y - from.height / 2) * .45 - 60}px) scale(${.45 + .55 * to.width / from.width})`, offset: .45 }, { transform: `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.width})` }], { duration: o.quick() ? 200 : 620, easing: "ease-in-out", fill: "forwards" }).finished; }
    plate.style.visibility = ""; el.hidden = true; hit.getAnimations().forEach(a => a.cancel()); hit.hidden = true; o.sound.duck?.(false); pulse(plate);
  }
  const pulse = plate => { if (!RM && !plate.hidden) plate.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 380, easing: "ease-out" }); };
  return { use, spin, pulse, el };
})();
