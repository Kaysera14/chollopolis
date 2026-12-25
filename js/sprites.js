/* Pixel art creatures drawn in code. Each body is a list of parts (ellipses, spikes and limbs)
   lit from the top left, with 4 shades and an outline. */
(function () {
  'use strict';
  const N = 48;
  function ramp(h, grey, dark) {
    const s = grey ? 10 : 68,
      c = (dh, ds, l) => {
        h = (h + 360) % 360;
        return hsl((h + dh + 360) % 360, Math.max(0, Math.min(90, s + ds)), l);
      };
    return dark
      ? [c(18, 0, 9), c(10, 0, 17), c(0, -8, 27), c(-10, -8, 40), c(-18, -5, 56)]
      : [c(22, -6, 15), c(14, -2, 29), c(4, 2, 45), c(-6, 8, 61), c(-14, 14, 78)];
  }
  function hsl(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l),
      f = n => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
      };
    return [f(0), f(8), f(4)];
  }
  function drawSprite(creatures) {
    const px = Array(N * N).fill(null),
      R = [
        ramp(
          creatures.h1,
          creatures.h1 === 0 && creatures.set !== 2 && /Golem|Spirit|Insect/.test(creatures.type),
          creatures.set === 5 || (creatures.set === 1 && creatures.h1 === 0),
        ),
        ramp(creatures.h2, creatures.h2 === 20 && creatures.h1 === 0),
        ramp(45, 1),
        ramp(creatures.h1 + 180),
      ];
    const set = (x, y, r, l) => {
      if (x >= 0 && y >= 0 && x < N && y < N) px[y * N + x] = R[r][Math.max(0, Math.min(4, l))];
    };
    const shade = (nx, ny, x, y) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)),
        v = -nx * 0.42 - ny * 0.62 + nz * 0.6 + ((x + y) & 1 ? 0.05 : -0.05);
      return v > 0.82 ? 4 : v > 0.48 ? 3 : v > 0.05 ? 2 : 1;
    };
    const g = {
      e(cx, cy, rx, ry, r = 0, a = 0) {
        // shaded ellipse
        const c = Math.cos(a),
          s = Math.sin(a),
          m = Math.max(rx, ry) + 1;
        for (let y = Math.floor(cy - m); y <= cy + m; y++)
          for (let x = Math.floor(cx - m); x <= cx + m; x++) {
            const dx = x + 0.5 - cx,
              dy = y + 0.5 - cy,
              u = (dx * c + dy * s) / rx,
              v = (-dx * s + dy * c) / ry,
              d = u * u + v * v;
            if (d <= 1) set(x, y, r, d > 0.8 && u * 0.5 + v > 0.1 ? 0 : shade(u * c - v * s, u * s + v * c, x, y));
          }
        return g;
      },
      l(x1, y1, x2, y2, a, b, r = 0) {
        const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            w = a + (b - a) * t;
          g.e(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, Math.max(0.7, w), Math.max(0.7, w), r);
        }
        return g;
      },
      t(p, r = 0) {
        // spike
        const [x1, y1, x2, y2, x3, y3] = p,
          A = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1),
          mx = Math.min(x1, x2, x3),
          Mx = Math.max(x1, x2, x3);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const X = x + 0.5,
              Y = y + 0.5,
              a = ((x2 - X) * (y3 - Y) - (x3 - X) * (y2 - Y)) / A,
              b = ((x3 - X) * (y1 - Y) - (x1 - X) * (y3 - Y)) / A,
              c = 1 - a - b;
            if (a >= -0.02 && b >= -0.02 && c >= -0.02) {
              const k = (X - mx) / (Mx - mx || 1);
              set(x, y, r, k < 0.3 ? 4 : k < 0.62 ? 3 : k < 0.85 ? 2 : 1);
            }
          }
        return g;
      },
      p(x, y, r, l) {
        set(x, y, r, l);
        return g;
      },
      raw(x, y, c) {
        if (px[y * N + x] !== undefined) px[y * N + x] = c;
        return g;
      },
      eyes(cx, y, gap, mode = 0) {
        // 0 normal, 1 angry, 2 glowing
        const br = creatures.op.includes('g');
        for (const s of [-1, 1]) {
          const x = Math.round(cx + s * gap) - 1;
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 3; i++)
              g.raw(x + i, y + j, br ? (j && j < 3 ? [225, 255, 250] : R[1][4]) : [22, 18, 34]);
          if (!br) {
            g.raw(x, y, [255, 255, 255])
              .raw(x + 1, y, [255, 255, 255])
              .raw(x, y + 1, [255, 255, 255])
              .raw(x + 1, y + 3, R[1][3])
              .raw(x + 2, y + 3, R[1][3]);
          }
          if (mode) {
            g.raw(s < 0 ? x + 2 : x, y - 1, R[0][0])
              .raw(x + 1, y - 1, R[0][0])
              .raw(s < 0 ? x : x + 2, y - 2, R[0][0])
              .raw(s < 0 ? x + 2 : x, y, R[0][0]);
          }
        }
        return g;
      },
      mouth(cx, y, w, d) {
        for (let i = -w; i <= w; i++) {
          g.raw(cx + i, y + (Math.abs(i) === w ? -1 : 0), R[0][0]);
          if (d && Math.abs(i) < w && i & 1) g.raw(cx + i, y + 1, [255, 255, 245]);
        }
        return g;
      },
    };
    const has = c => creatures.op.includes(c),
      pair = f => {
        f(1);
        f(-1);
      };
    const X = (s, d) => 24 + s * d;
    const horns = (y, gap, tall = 8) =>
      has('h') &&
      pair(s =>
        g
          .l(X(s, gap), y, X(s, gap + 3), y - tall * 0.6, 1.9, 1.3, 2)
          .l(X(s, gap + 3), y - tall * 0.6, X(s, gap + 1), y - tall, 1.2, 0.6, 2),
      );
    const crown = y => {
      if (has('k')) {
        const R0 = R[2];
        R[2] = ramp(44);
        g.t([17, y - 7, 17, y + 1, 22, y + 1], 2)
          .t([31, y - 7, 26, y + 1, 31, y + 1], 2)
          .t([24, y - 9, 20, y + 1, 28, y + 1], 2);
        for (let i = 17; i < 31; i++) g.p(i, y, 2, 3).p(i, y + 1, 2, 1);
        R[2] = R0;
      }
    };
    const wings = (y, k = 1) =>
      has('w') &&
      pair(s => {
        g.t([X(s, 6), y, X(s, 22), y - 15 * k, X(s, 20), y + 5], 1)
          .t([X(s, 6), y, X(s, 20), y + 5, X(s, 12), y + 9], 1)
          .l(X(s, 6), y, X(s, 22), y - 15 * k, 1.3, 0.8, 0)
          .l(X(s, 7), y + 1, X(s, 20), y + 4, 0.9, 0.6, 0);
      });
    const flame = (x, y, h = 9) => {
      const o = R[1];
      R[1] = creatures.set === 4 ? ramp(195) : ramp(26);
      g.e(x, y, 3.6, h * 0.5, 1).t([x - 3, y - 1, x + 3, y - 1, x + 1, y - h], 1);
      R[1] = creatures.set === 4 ? ramp(185) : ramp(50);
      g.e(x, y + 1, 1.8, h * 0.28, 1);
      R[1] = o;
    };
    const F = {
      beast() {
        if (has('t')) g.l(32, 38, 41, 32, 2.8, 3.4).l(41, 32, 43, 23, 3.4, 1.4, has('f') ? 1 : 0);
        if (has('f')) flame(42, 21, 10);
        g.e(24, 36, 9.5, 8).e(24, 38, 5.5, 6, 1);
        pair(s => g.l(X(s, 6), 38, X(s, 7), 44, 2.7, 2.4).e(X(s, 7.5), 45, 3.2, 1.8, has('c') ? 2 : 0));
        if (has('l')) pair(s => g.l(X(s, 5), 16, X(s, 9), 3, 2.7, 1.9).l(X(s, 5.6), 14, X(s, 8.6), 6, 1.2, 0.8, 1));
        else if (has('a'))
          pair(s =>
            g
              .l(X(s, 5), 13, X(s, 10), 5, 1.1, 0.8, 2)
              .l(X(s, 8), 8, X(s, 14), 7, 0.9, 0.7, 2)
              .l(X(s, 10), 5, X(s, 9), 1, 0.8, 0.6, 2)
              .e(X(s, 11), 17, 3.4, 1.8, 0, s * 0.4),
          );
        else pair(s => g.t([X(s, 3), 13, X(s, 11), 18, X(s, 11), 5]).t([X(s, 6), 13, X(s, 10), 15, X(s, 10), 8], 1));
        if (!has('a')) horns(12, 4, 9);
        g.e(24, 20, 11.5, 9.5).e(24, 25, 5.6, 4, 1);
        g.eyes(24, 17, 5.5, has('c') || has('h') ? 1 : 0);
        g.raw(23, 23, [25, 18, 30]).raw(24, 23, [25, 18, 30]).mouth(24, 27, 2, has('c'));
        if (has('f')) flame(24, 9, 9);
      },
      dragon() {
        wings(25, 1.1);
        g.l(31, 39, 41, 41, 3.4, 2.2).l(41, 41, 45, 33, 2.2, 0.9);
        g.t([43, 34, 47, 33, 45, 27], 1);
        g.e(24, 34, 9.5, 10.5);
        for (let i = 0; i < 5; i++) g.e(24, 29 + i * 3, 5.4 - i * 0.3, 1.9, 1);
        pair(s =>
          g
            .l(X(s, 8), 30, X(s, 12), 35, 2.2, 1.7)
            .e(X(s, 7), 44, 4.2, 2.4)
            .p(X(s, 10) | 0, 45, 2, 4)
            .p(X(s, 7) | 0, 45, 2, 4),
        );
        if (has('s')) pair(s => g.t([X(s, 9), 13, X(s, 9), 20, X(s, 16), 12], 1));
        horns(10, 5, 9);
        g.e(24, 16, 10, 8).e(24, 21, 7.2, 4.6);
        g.eyes(24, 13, 5.5, 1).raw(22, 19, [20, 14, 26]).raw(26, 19, [20, 14, 26]).mouth(24, 23, 4, 1);
        if (has('f')) flame(24, 6, 8);
      },
      fish() {
        const gl = has('s');
        g.t([33, 26, 45, 15, 44, 37], 1).t([20, 15, 33, 17, 28, 4], 1).t([20, 36, 30, 35, 28, 45], 1);
        if (gl)
          for (let i = 0; i < 9; i++) {
            const a = i * 0.7,
              x = 21 + Math.cos(a) * 14,
              y = 26 + Math.sin(a) * 13;
            g.t(
              [
                21 + Math.cos(a - 0.15) * 11,
                26 + Math.sin(a - 0.15) * 10,
                21 + Math.cos(a + 0.15) * 11,
                26 + Math.sin(a + 0.15) * 10,
                x + Math.cos(a) * 3,
                y + Math.sin(a) * 3,
              ],
              2,
            );
          }
        g.e(21, 26, gl ? 13 : 15, gl ? 12 : 10).e(20, 31, 9, 4.5, 1);
        g.t([24, 27, 33, 32, 24, 33], 1);
        for (let i = 0; i < 3; i++) g.p(27 + i * 3, 21, 0, 4).p(28 + i * 3, 25, 0, 1);
        const b = creatures.op.includes('g');
        g.e(12, 23, 3.4, 3.4, 2);
        g.raw(11, 22, [20, 16, 30])
          .raw(12, 22, [20, 16, 30])
          .raw(11, 23, [20, 16, 30])
          .raw(12, 23, [20, 16, 30])
          .raw(11, 22, [255, 255, 255]);
        if (has('a')) {
          for (let i = 0; i < 9; i++)
            g.raw(6 + i, 30, [30, 16, 30]).raw(6 + i, 31, i & 1 ? [255, 255, 250] : [30, 16, 30]);
        } else g.raw(7, 29, [30, 16, 30]).raw(8, 30, [30, 16, 30]).raw(9, 30, [30, 16, 30]);
      },
      bird() {
        if (has('w')) wings(26, 1);
        else pair(s => g.e(X(s, 13), 30, 4.6, 10, 0, s * -0.35).e(X(s, 14.5), 34, 2.4, 6, 1, s * -0.35));
        g.t([18, 40, 30, 40, 24, 47], 1);
        pair(s => g.l(X(s, 4), 41, X(s, 5), 45, 1, 1, 1).e(X(s, 5.5), 45.5, 2.8, 1.2, 1));
        g.e(24, 30, 11, 12.5).e(24, 33, 7, 8.5, 1);
        for (let j = 0; j < 3; j++) for (let i = -1; i < 2; i++) g.p(24 + i * 4 + (j & 1) * 2, 31 + j * 3, 1, 1);
        if (has('c')) pair(s => g.t([X(s, 4), 10, X(s, 11), 14, X(s, 11), 2]));
        horns(9, 4, 8);
        g.e(24, 16, 10, 9);
        if (has('c')) pair(s => g.e(X(s, 4.8), 16, 4.6, 4.6, 2));
        g.eyes(24, 14, has('c') ? 4.8 : 5, creatures.r > 2 ? 1 : 0).t([20.5, 19, 27.5, 19, 24, 26], 1);
        if (!has('c') && !has('h')) g.l(24, 8, 28, 2, 1.7, 0.8).l(23, 8, 21, 3, 1.4, 0.7);
      },
      bat() {
        pair(s => {
          g.t([X(s, 5), 22, X(s, 23), 9, X(s, 21), 32], 1)
            .t([X(s, 5), 22, X(s, 16), 24, X(s, 13), 35], 1)
            .l(X(s, 5), 22, X(s, 23), 9, 1.2, 0.8)
            .l(X(s, 6), 23, X(s, 21), 31, 0.9, 0.6);
          g.t([X(s, 2), 16, X(s, 10), 19, X(s, 9), 5]).t([X(s, 5), 15, X(s, 9), 17, X(s, 8.4), 9], 1);
          g.l(X(s, 3), 36, X(s, 4), 41, 1.3, 1);
        });
        g.e(24, 25, 10, 12).e(24, 30, 6, 6, 1).eyes(24, 20, 4.6).mouth(24, 27, 3, 1);
      },
      slime() {
        const y = 32;
        g.e(24, y + 5, 19, 9);
        g.e(24, y - 3, 14, 15);
        if (has('o')) g.e(10, 16, 3, 3).e(39, 12, 2.2, 2.2).e(36, 20, 1.5, 1.5);
        g.e(15, 41, 3.6, 2, 1).e(33, 42, 4, 1.8, 1);
        for (const [x, yy] of [
          [17, 20],
          [18, 19],
          [19, 18],
          [16, 22],
          [16, 23],
        ])
          g.raw(x, yy, [255, 255, 255]);
        crown(15);
        g.eyes(24, y - 7, 6).mouth(24, y + 2, has('k') ? 5 : 3, has('k'));
        if (has('k')) pair(s => g.l(X(s, 16), 34, X(s, 20), 25, 2.4, 2.8));
      },
      fungus() {
        pair(s => g.e(X(s, 5), 45, 4, 2));
        g.e(24, 35, 9.5, 10, 2).e(24, 18, 20, 11).e(24, 26, 15, 2.6, 2);
        for (const [x, y, r] of [
          [15, 15, 3.4],
          [26, 11, 2.8],
          [35, 18, 3],
          [22, 20, 1.8],
        ])
          g.e(x, y, r, r * 0.85, 1);
        g.eyes(24, 31, 4.6).mouth(24, 38, 2);
        pair(s => g.e(X(s, 11), 36, 2.2, 3.2, 2, s * 0.4));
      },
      plant() {
        pair(s => g.l(X(s, 4), 41, X(s, 6), 45, 2, 2.2).l(X(s, 10), 31, X(s, 16), 27, 1.8, 2.6, 1));
        g.e(24, 31, 11.5, 12);
        g.t([12, 20, 24, 23, 9, 7], 1)
          .t([36, 20, 24, 23, 39, 7], 1)
          .t([18, 20, 30, 20, 24, 3], 1)
          .e(24, 21, 12, 4.4, 1);
        if (has('s')) {
          pair(s => g.t([X(s, 9), 27, X(s, 9), 33, X(s, 17), 34], 2));
          g.e(24, 10, 3.5, 3.5, 3);
        }
        g.eyes(24, 28, 5).mouth(24, 36, 3);
      },
      golem() {
        if (has('w')) wings(22, 0.9);
        pair(s => {
          g.e(X(s, 7), 43, 5, 3.6).e(X(s, 15), 25, 5, 5).e(X(s, 17), 34, 5.4, 6);
        });
        g.e(24, 31, 12, 11.5);
        if (has('s'))
          pair(s => g.t([X(s, 10), 18, X(s, 15), 23, X(s, 17), 9], 1).t([X(s, 4), 12, X(s, 9), 14, X(s, 9), 2], 1));
        horns(11, 5, 9);
        g.e(24, 16, 9, 7.6);
        g.e(24, 33, 4, 4, 1).e(23, 32, 1.8, 1.8, 2);
        for (const [x, y] of [
          [15, 27],
          [16, 28],
          [16, 29],
          [33, 36],
          [32, 37],
          [31, 37],
          [38, 32],
          [39, 33],
          [9, 35],
          [10, 36],
        ])
          g.p(x, y, 0, 0);
        if (has('f')) {
          flame(24, 8, 9);
          g.p(18, 36, 1, 3).p(19, 37, 1, 3).p(30, 28, 1, 3);
        }
        if (has('o')) {
          for (let i = -20; i <= 20; i++) g.p(24 + i, Math.round(20 + Math.sin(i / 7) * 3), 1, i < 0 ? 4 : 2);
        }
        g.eyes(24, 14, 4.5, 1).mouth(24, 21, 3);
      },
      spirit() {
        for (let i = 0; i < 5; i++) g.l(12 + i * 6, 34, 10 + i * 6.6 + (i & 1 ? 2 : -1), 42 + (i & 1 ? 4 : 0), 3, 0.9);
        g.e(24, 23, 13, 15).e(24, 32, 13, 7);
        pair(s => g.l(X(s, 12), 27, X(s, 19), 23, 2.6, 1.9));
        if (has('f')) flame(24, 8, 12);
        horns(11, 6, 10);
        if (creatures.id === 69) {
          g.e(24, 23, 8.5, 9.5, 2);
          for (let y = 19; y < 25; y++)
            for (const s of [-1, 1])
              for (let i = 0; i < 4; i++) g.raw((X(s, 3) + (s > 0 ? i : -i)) | 0, y, [16, 10, 24]);
          pair(s => g.raw(X(s, 5) | 0, 21, R[1][4]).raw(X(s, 5) | 0, 22, R[1][3]));
          g.mouth(24, 29, 4, 1).l(43, 8, 39, 45, 0.9, 0.9, 2).l(43, 8, 31, 5, 1.7, 0.7, 1);
        } else g.eyes(24, 19, 5).e(24, 28, 2.4, 2.8, 1).e(24, 28.5, 1.4, 1.8, 0);
      },
      serpent() {
        g.e(24, 40, 18, 5.6).e(25, 35, 14, 5).l(30, 35, 33, 24, 5, 4.6).l(33, 24, 24, 16, 4.6, 5);
        for (let i = 0; i < 7; i++) g.e(9 + i * 5, 42 + Math.abs(i - 3) * -0.6, 1.7, 1.7, 1);
        g.l(8, 40, 3, 34, 2.2, 0.7);
        if (has('f')) pair(s => g.t([X(s, 6) - 2, 10, X(s, 7) - 2, 19, X(s, 16) - 2, 7], 1));
        if (has('h')) pair(s => g.l(X(s, 4) - 2, 9, X(s, 8) - 2, 1, 1.6, 0.6, 2));
        g.e(22, 15, 10, 8)
          .e(22, 20, 6.5, 4, 1)
          .eyes(22, 12, 5, 1)
          .raw(21, 24, [230, 50, 70])
          .raw(21, 25, [230, 50, 70])
          .raw(20, 26, [230, 50, 70])
          .raw(22, 26, [230, 50, 70]);
      },
      octopus() {
        pair(s => {
          g.l(X(s, 5), 32, X(s, 7), 44, 3, 1.4)
            .l(X(s, 9), 30, X(s, 15), 42, 3, 1.5)
            .l(X(s, 11), 28, X(s, 20), 35, 2.8, 1.8)
            .l(X(s, 20), 35, X(s, 22), 29, 1.8, 0.9)
            .e(X(s, 6), 38, 1, 1, 1)
            .e(X(s, 12), 37, 1, 1, 1);
        });
        horns(8, 6, 8);
        g.e(24, 19, 14, 14).e(18, 11, 2.2, 1.6, 1).e(31, 13, 1.6, 1.2, 1);
        g.eyes(24, 21, 5.5, has('h') ? 1 : 0).mouth(24, 28, 3, has('h'));
        if (has('c')) {
          const o = R[2];
          R[2] = ramp(0, 1, 1);
          g.e(24, 9, 14, 3.4, 2).e(24, 6, 9, 5, 2);
          R[2] = o;
          g.raw(23, 5, [255, 255, 255])
            .raw(24, 5, [255, 255, 255])
            .raw(23, 6, [255, 255, 255])
            .raw(24, 6, [255, 255, 255]);
        }
      },
      crab() {
        pair(s => {
          for (let i = 0; i < 3; i++) g.l(X(s, 11), 33 + i * 2, X(s, 19 - i * 2), 38 + i * 3, 1.6, 0.8);
          g.l(X(s, 12), 27, X(s, 18), 20, 2, 2)
            .e(X(s, 18), 14, 5, 6)
            .t([X(s, 16), 7, X(s, 19), 14, X(s, 20), 5], 1);
          g.l(X(s, 5), 22, X(s, 6), 15, 1.2, 1.2).e(X(s, 6), 14, 3, 3, 2);
          g.raw(X(s, 6) | 0, 13, [20, 14, 26]).raw(X(s, 6) | 0, 14, [20, 14, 26]);
        });
        g.e(24, 31, 15, 9.5).e(24, 35, 9, 4, 1).mouth(24, 32, 3);
      },
      jellyfish() {
        for (let i = 0; i < 6; i++)
          g.l(12 + i * 5, 25, 11 + i * 5 + Math.sin(i * 2) * 3, 34, 1.8, 1.5, i & 1 ? 1 : 0).l(
            11 + i * 5 + Math.sin(i * 2) * 3,
            34,
            12 + i * 5 - Math.sin(i) * 3,
            45,
            1.5,
            0.7,
            i & 1 ? 1 : 0,
          );
        g.e(24, 18, 17, 13).e(24, 26, 16, 4, 1);
        if (has('h')) {
          g.l(24, 6, 33, 1, 1, 0.8).l(33, 1, 38, 7, 0.8, 0.8).e(38, 9, 3, 3, 1);
        }
        g.e(16, 11, 2, 1.4, 1).e(32, 12, 2.6, 1.8, 1).eyes(24, 16, 5.5).mouth(24, 23, 2);
      },
      beetle() {
        pair(s => {
          for (let i = 0; i < 3; i++) g.l(X(s, 10), 26 + i * 5, X(s, 19), 23 + i * 8, 1.4, 0.8);
        });
        g.e(24, 31, 13, 14);
        for (let y = 20; y < 45; y++) g.p(24, y, 0, 0);
        pair(s => g.e(X(s, 6), 30, 2.4, 3, 1).e(X(s, 5), 38, 1.7, 2, 1));
        if (has('h')) g.l(24, 12, 24, 2, 2.2, 1, 2);
        else pair(s => g.l(X(s, 3), 11, X(s, 9), 3, 0.9, 0.8));
        g.e(24, 15, 9, 6.4).eyes(24, 13, 4.6);
      },
      wasp() {
        pair(s => g.e(X(s, 13), 15, 9, 5, 2, s * -0.6).e(X(s, 11), 23, 6, 3.4, 2, s * 0.3));
        pair(s => g.l(X(s, 7), 29, X(s, 13), 34, 1, 0.8));
        for (let i = 0; i < 5; i++) g.e(24, 27 + i * 3.6, 7.5 - i * 1, 3, i & 1 ? 1 : 0);
        g.t([22, 43, 26, 43, 24, 48], 2);
        pair(s => g.l(X(s, 3), 9, X(s, 8), 2, 0.8, 0.8));
        g.e(24, 16, 9, 8).eyes(24, 14, 4.8, 1).mouth(24, 21, 2);
      },
      caterpillar() {
        for (let i = 4; i >= 0; i--) {
          const x = 20 + i * 5.6,
            y = 35 - Math.sin(i * 1.25) * 6;
          g.e(x, y + 6, 2, 2.6, 1)
            .e(x, y, 6, 6.4, i & 1 ? 1 : 0)
            .t([x - 2, y - 5, x + 2, y - 5, x, y - 11], 2);
        }
        g.e(14, 28, 10.5, 10.5);
        g.l(10, 19, 7, 11, 0.9, 0.8)
          .l(18, 19, 21, 11, 0.9, 0.8)
          .e(7, 10, 1.7, 1.7, 1)
          .e(21, 10, 1.7, 1.7, 1)
          .eyes(13, 25, 4.6)
          .mouth(13, 33, 2);
      },
      spider() {
        pair(s => {
          for (let i = 0; i < 4; i++) {
            const y = 20 + i * 4;
            g.l(X(s, 8), y + 3, X(s, 17 + (i % 2)), y - 7 + i * 3, 1.5, 1.2).l(
              X(s, 17 + (i % 2)),
              y - 7 + i * 3,
              X(s, 21),
              y + 6 + i * 3,
              1.2,
              0.7,
            );
          }
        });
        g.e(24, 33, 11.5, 11).e(24, 36, 4, 5, 1).e(24, 20, 8.5, 7.5).eyes(24, 18, 4.4, 1);
        g.raw(21, 15, R[1][4]).raw(26, 15, R[1][4]).raw(24, 14, R[1][4]).raw(23, 14, R[1][4]);
        pair(s => g.l(X(s, 2.4), 25, X(s, 2), 29, 1.1, 0.6, 2));
      },
      mantis() {
        g.l(26, 30, 38, 42, 5, 2.4)
          .l(24, 18, 26, 32, 3, 4)
          .l(28, 34, 22, 45, 1.2, 0.8)
          .l(32, 38, 34, 46, 1.2, 0.8)
          .t([28, 27, 45, 30, 37, 41], 1);
        pair(s =>
          g
            .l(X(s, 3), 23, X(s, 12), 28, 1.7, 1.6)
            .l(X(s, 12), 28, X(s, 15), 12, 2.6, 0.8)
            .t([X(s, 12), 26, X(s, 17), 22, X(s, 15), 8], 1),
        );
        pair(s => g.l(X(s, 3), 8, X(s, 8), 1, 0.8, 0.7));
        g.t([14, 8, 34, 8, 24, 21]).e(24, 11, 9, 4.5);
        pair(s => g.e(X(s, 8), 10, 3.4, 3.8, 3));
        g.raw(16, 9, [20, 10, 20]).raw(32, 9, [20, 10, 20]).mouth(24, 15, 1);
      },
      moth() {
        pair(s => {
          g.e(X(s, 13), 17, 11, 9.5, 0, s * -0.5)
            .e(X(s, 11), 32, 8, 8, 0, s * 0.4)
            .e(X(s, 14), 16, 4.6, 4.6, 1)
            .e(X(s, 14), 16, 2, 2, 3)
            .e(X(s, 11), 33, 3.2, 3.2, 1);
          g.l(X(s, 2), 10, X(s, 8), 2, 0.9, 1.4, 1);
        });
        g.e(24, 30, 4, 11, 2).e(24, 17, 6.4, 6.4, 2).eyes(24, 15, 3.2);
      },
      demon() {
        wings(20, 1.1);
        g.l(30, 40, 41, 42, 1.4, 1.2).l(41, 42, 44, 35, 1.2, 1).t([41, 36, 47, 36, 44, 30], 1);
        pair(s =>
          g
            .l(X(s, 5), 38, X(s, 7), 45, 3.2, 2.6)
            .l(X(s, 10), 25, X(s, 16), 33, 3.2, 2.8)
            .t([X(s, 14), 34, X(s, 18), 34, X(s, 18), 41], 2),
        );
        g.e(24, 31, 10.5, 10).e(24, 32, 5, 6, 1);
        if (has('f')) flame(24, 7, 10);
        pair(s => g.l(X(s, 6), 12, X(s, 13), 8, 2.6, 2, 2).l(X(s, 13), 8, X(s, 12), 0, 2, 0.7, 2));
        crown(9);
        g.e(24, 17, 9.5, 8.5).eyes(24, 14, 4.8, 1).mouth(24, 22, 5, 1);
      },
    };
    F[creatures.shape]();
    const o = px.slice(),
      ink = R[0][0].map(v => Math.round(v * 0.45));
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        if (
          !o[y * N + x] &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([a, b]) => x + a >= 0 && x + a < N && y + b >= 0 && y + b < N && o[(y + b) * N + x + a])
        )
          px[y * N + x] = ink;
    return px;
  }
  const memo = {};
  window.sprite = id => {
    if (memo[id]) return memo[id];
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d'),
      im = x.createImageData(N, N);
    drawSprite(GameData.CR[id]).forEach((p, i) => {
      if (p) {
        im.data[i * 4] = p[0];
        im.data[i * 4 + 1] = p[1];
        im.data[i * 4 + 2] = p[2];
        im.data[i * 4 + 3] = 255;
      }
    });
    x.putImageData(im, 0, 0);
    return (memo[id] = c.toDataURL());
  };
})();
