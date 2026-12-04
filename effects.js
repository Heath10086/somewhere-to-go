// Illustration coordinates match the 1672 × 941 paper spreads.
function mountPaperEffects({onBrush, onUncover}) {
  const effects = {clearSnow() {}, resetSnow() {}};
  if (!window.p5) return effects;

  function paintedLayer(host, file, paint) {
    let redraw = () => {};
    const picture = new Image();
    picture.onload = () => redraw();
    picture.src = file;
    new p5(p => {
      p.setup = () => {
        p.pixelDensity(1);
        p.createCanvas(1672, 941).parent(host);
        p.noLoop();
        redraw = () => p.redraw();
      };
      p.draw = () => {
        p.clear();
        if (picture.complete && picture.naturalWidth) paint(p, picture);
      };
    }, host);
    return () => redraw();
  }
  paintedLayer(document.querySelector('#dash'), 'art/dashboard.png', (p, image) => {
    p.drawingContext.drawImage(image, 0, 686);
  });

  const host = document.querySelector('#snow');
  let cleared = false;
  effects.clearSnow = () => { cleared = true; host.hidden = true; };
  new p5(p => {
    const w = 640, h = 260;
    let snow, previous, distance = 0;
    p.setup = () => {
      p.pixelDensity(1);
      const canvas = p.createCanvas(w, h).parent(host).elt;
      p.noLoop();
      snow = p.createGraphics(w, h);
      snow.noStroke();
      p.randomSeed(2019);
      // Overlapping flakes give the edge an uneven, brushed-paper profile.
      for (let i = 0; i < 3900; i++) {
        const a = p.random(p.TWO_PI), r = Math.sqrt(p.random());
        const x = w * (.51 + .463 * r * Math.cos(a));
        const y = h * (.5 + .41 * r * Math.sin(a));
        const shade = p.random(215, 248);
        snow.fill(shade, shade - 1, shade - 4, 205);
        snow.ellipse(x, y, p.random(7, 27), p.random(5, 16));
      }
      const untouched = snow.get();
      effects.resetSnow = () => {
        cleared = false; previous = null; distance = 0; host.hidden = false;
        snow.clear(); snow.image(untouched,0,0); p.redraw();
      };
      function brush(e) {
        const box = canvas.getBoundingClientRect();
        const x = (e.clientX - box.left) * w / box.width;
        const y = (e.clientY - box.top) * h / box.height;
        snow.erase();
        snow.stroke(255); snow.strokeWeight(63);
        if (previous) {
          snow.line(previous.x, previous.y, x, y);
          distance += Math.hypot(x - previous.x, y - previous.y);
        }
        snow.noStroke(); snow.circle(x, y, 63); snow.noErase();
        previous = {x,y};
        p.redraw();
        if (distance > w * .75 && !cleared) onUncover();
      }
      canvas.onpointerdown = e => {onBrush(); previous = null; canvas.setPointerCapture(e.pointerId); brush(e);};
      canvas.onpointermove = e => {if (previous && !cleared) brush(e);};
      canvas.onpointerup = canvas.onpointercancel = () => { previous = null; };
    };
    p.draw = () => {p.clear(); if (!cleared && snow) p.image(snow, 0, 0);};
  }, host);
  return effects;
}

function turnDiaryCover(opening, complete) {
  if (!window.p5) { complete(); return; }
  const cover = opening.querySelector('.opening-cover');
  const started = performance.now();
  new p5(sketch => {
    sketch.setup = () => { sketch.noCanvas(); };
    sketch.draw = () => {
      const elapsed = performance.now() - started;
      const turn = Math.min(elapsed / 850, 1);
      const eased = turn * turn * (3 - 2 * turn);
      cover.style.transform = 'rotateY(' + (-165 * eased) + 'deg)';
      opening.style.opacity = String(1 - Math.min(Math.max((elapsed - 410) / 550, 0), 1));
      if (elapsed >= 960) {
        sketch.remove();
        complete();
      }
    };
  });
}
