const test = require('node:test');
const assert = require('node:assert/strict');
const context = require('../client/js/comparisonContext');
test('YOLO xyxy được đổi sang xywh cho vùng hiển thị', () => {
  const regions = context.regionsFromDetections([{label:'logo', confidence:0.8, box:[0.1,0.2,0.4,0.6]}]);
  assert.equal(regions.length, 1);
  assert.equal(regions[0].type, 'brand');
  assert.ok(Math.abs(regions[0].box[2] - 0.3) < 1e-8);
  assert.ok(Math.abs(regions[0].box[3] - 0.4) < 1e-8);
});
test('Bỏ hộp sai và không coi underlay là CTA', () => {
  const regions = context.regionsFromDetections([
    {label:'text', box:[0.4,0.2,0.1,0.6]},
    {label:'logo', box:[0,0,2,1]},
    {label:'underlay', box:[0,0,1,1]}
  ]);
  assert.equal(regions.length, 1);
  assert.equal(regions[0].type, 'other');
});
