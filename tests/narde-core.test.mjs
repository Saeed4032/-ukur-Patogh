// تست‌های موتور تخته‌نرد — اجرا: node --test tests/narde-core.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const N = require("../js/narde-core.js");

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

test("وضعیت شروع: هر طرف ۱۵ مهره", () => {
  for (const variant of ["standard", "iranian"]) {
    const C = N.create(variant);
    const s = C.start();
    assert.equal(C.countOn(s, 0), 15);
    assert.equal(C.countOn(s, 1), 15);
  }
});

for (const variant of ["standard", "iranian"]) {
  test("بازی‌های تصادفی (" + variant + ") تمام می‌شوند و مهره‌ها گم نمی‌شوند", () => {
    const C = N.create(variant);
    for (let g = 0; g < 100; g++) {
      const rnd = rng(g * 7919 + (variant === "iranian" ? 1 : 0));
      let s = C.start();
      let done = false;
      for (let t = 0; t < 600 && !done; t++) {
        const dice = C.rollDice(rnd);
        s = C.best(s, dice, s.turn).state;
        assert.equal(C.countOn(s, 0), 15, "بازی " + g + " نوبت " + t);
        assert.equal(C.countOn(s, 1), 15, "بازی " + g + " نوبت " + t);
        for (let i = 1; i <= 24; i++) {
          const b = s.pts[i];
          if (b) assert.ok(b.n > 0, "خانه‌ی خالی با n=0 در " + i);
        }
        const res = C.result(s);
        if (res) { assert.ok([1, 2, 3].includes(res.kind)); done = true; break; }
        s = C.endTurn(s);
      }
      assert.ok(done, "بازی " + g + " تمام نشد");
    }
  });
}

