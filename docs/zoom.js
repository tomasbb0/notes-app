// Zoom and pan for one picture: pinch, scroll wheel / trackpad, double-tap
// or double-click, and buttons. Used by Read live and the note's image viewer.
(function (root) {
  function attachZoom(box, img, opts) {
    opts = opts || {};
    const MAX = opts.max || 6;
    let s = 1,
      x = 0,
      y = 0;
    const pts = new Map();
    let prev = null; // last pinch: { d, mx, my }
    let lastTap = { t: 0, x: 0, y: 0 };
    let moved = 0;

    function apply() {
      if (s <= 1.001) {
        s = 1;
        x = 0;
        y = 0;
      }
      // Keep the picture covering its own frame: no panning it out of view
      const mx = (img.offsetWidth * (s - 1)) / 2,
        my = (img.offsetHeight * (s - 1)) / 2;
      x = Math.max(-mx, Math.min(mx, x));
      y = Math.max(-my, Math.min(my, y));
      img.style.transform = s === 1 ? "" : "translate(" + x + "px," + y + "px) scale(" + s + ")";
      box.classList.toggle("zoomed", s > 1);
      if (opts.onChange) opts.onChange({ s, x, y });
    }

    // Zoom by f, keeping the point under (cx, cy) in place
    function zoomAt(f, cx, cy) {
      const r = img.getBoundingClientRect();
      const ns = Math.max(1, Math.min(MAX, s * f));
      const k = ns / s;
      x += (cx - (r.left + r.width / 2)) * (1 - k);
      y += (cy - (r.top + r.height / 2)) * (1 - k);
      s = ns;
      apply();
    }
    function zoomCenter(f) {
      const r = img.getBoundingClientRect();
      zoomAt(f, r.left + r.width / 2, r.top + r.height / 2);
    }

    box.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        // Trackpad pinch arrives as ctrl+wheel with small steps
        zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0025)), e.clientX, e.clientY);
      },
      { passive: false },
    );
    // Safari's own pinch would zoom the whole page instead
    ["gesturestart", "gesturechange"].forEach((t) =>
      box.addEventListener(t, (e) => e.preventDefault()),
    );

    box.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      try {
        box.setPointerCapture(e.pointerId);
      } catch (_) {}
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) moved = 0;
      prev = null;
    });
    box.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y),
          mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        if (prev && prev.d > 0) {
          zoomAt(d / prev.d, mx, my);
          x += mx - prev.mx;
          y += my - prev.my;
          apply();
        }
        prev = { d, mx, my };
      } else if (s > 1) {
        x += dx;
        y += dy;
        apply();
      }
    });
    function end(e) {
      if (!pts.delete(e.pointerId)) return;
      prev = null;
      if (pts.size || moved > 10) return;
      // Double-tap / double-click: zoom in there, or back out
      const now = Date.now();
      if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        if (s > 1) reset();
        else zoomAt(2.5, e.clientX, e.clientY);
        lastTap.t = 0;
      } else lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);

    function reset() {
      s = 1;
      apply();
    }
    return {
      reset,
      zoomIn: () => zoomCenter(1.4),
      zoomOut: () => zoomCenter(1 / 1.4),
      get: () => ({ s, x, y }),
      set: (st) => {
        s = (st && st.s) || 1;
        x = (st && st.x) || 0;
        y = (st && st.y) || 0;
        apply();
      },
      refresh: apply,
    };
  }
  root.attachZoom = attachZoom;
})(typeof window !== "undefined" ? window : globalThis);
