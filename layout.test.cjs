// Run with node layout.test.cjs from the project root.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const inputs = {};
for (const [id, value] of Object.entries({
  pw: 29.7,
  ph: 45,
  space: 1,
  margin: 2,
  bleed: 0,
  scalePct: 100,
  edge0: 0.5,
  edge1: 0.5,
  edge2: 0.5,
  edge3: 1,
}))
  inputs[id] = { valueAsNumber: value };
Object.assign(inputs, {
  turn: { checked: true },
  marks: { checked: false },
  caption: { value: "" },
  framed: { checked: true },
});
const studio = vm.runInNewContext(
  fs
    .readFileSync("app.js", "utf8")
    .split("const CONFIG = window.MB_CONFIG")[0] + "\nStudio",
  { document: { getElementById: (id) => inputs[id] } },
);
const photo = { format: "7x10", copies: 17 };
assert.deepEqual(
  Array.from(studio.plan([photo]).pages, (p) => p.items.length),
  [16, 1],
);
const f = studio.spec(photo);
assert.equal(f.w - f.l - f.r, 60);
assert.equal(f.h - f.t - f.d, 85);
inputs.edge0.valueAsNumber = 8;
assert.throws(() => studio.plan([photo]));
inputs.edge0.valueAsNumber = 0.5;
inputs.bleed.valueAsNumber = 2;
assert.throws(() => studio.plan([photo]));
inputs.bleed.valueAsNumber = 0;
for (const [w, h] of [
  [21, 29.7],
  [29.7, 42],
  [32, 48],
  [29.7, 45],
]) {
  inputs.pw.valueAsNumber = w;
  inputs.ph.valueAsNumber = h;
  const plan = studio.plan([
    photo,
    { format: "4x6", copies: 35 },
    { format: "9x5", copies: 19 },
  ]);
  assert.equal(plan.pages.flatMap((p) => p.items).length, 71);
  for (const page of plan.pages) {
    const boxes = page.items.map((j) => [
      j.x,
      j.y,
      j.x + (j.rot ? j.h : j.w),
      j.y + (j.rot ? j.w : j.h),
    ]);
    for (const a of boxes) {
      assert(
        a[0] >= 2 && a[1] >= 2 && a[2] <= w * 10 - 2 && a[3] <= h * 10 - 2,
      );
      for (const b of boxes)
        if (a !== b)
          assert(
            a[2] + 1 <= b[0] ||
              b[2] + 1 <= a[0] ||
              a[3] + 1 <= b[1] ||
              b[3] + 1 <= a[1],
          );
    }
  }
}
console.log("Layout checks passed");
