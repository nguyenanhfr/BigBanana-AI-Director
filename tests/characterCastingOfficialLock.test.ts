import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  assessCharacterCastingUploadMetadata,
  getCharacterCanonicalImage,
  getCharacterCastingStatusLabel,
  isCharacterCastingLocked,
  sortCharacterCastingRepairCandidates,
} from '../services/characterCastingService.ts';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('character casting assessment distinguishes direct-lock, needs-repair, and rejected uploads', () => {
  assert.equal(
    assessCharacterCastingUploadMetadata({
      name: 'official-character.png',
      size: 600 * 1024,
      width: 1600,
      height: 1600,
    }).assessment,
    'direct-lock'
  );

  assert.equal(
    assessCharacterCastingUploadMetadata({
      name: 'xiaoshou-character-sheet.png',
      size: 7 * 1024 * 1024,
      width: 6431,
      height: 1180,
    }).assessment,
    'direct-lock'
  );

  assert.equal(
    assessCharacterCastingUploadMetadata({
      name: 'screenshot-role.png',
      size: 180 * 1024,
      width: 1024,
      height: 768,
    }).assessment,
    'needs-repair'
  );

  assert.equal(
    assessCharacterCastingUploadMetadata({
      name: 'screenshot-wide-role.png',
      size: 7 * 1024 * 1024,
      width: 6431,
      height: 1180,
    }).assessment,
    'needs-repair'
  );

  assert.equal(
    assessCharacterCastingUploadMetadata({
      name: 'tiny-role.png',
      size: 50 * 1024,
      width: 320,
      height: 320,
    }).assessment,
    'rejected'
  );
});

test('character casting helpers require approved official pack for locked status label', () => {
  const character = {
    id: 'char-1',
    name: '小兽',
    gender: '未说明',
    age: '幼年',
    personality: '倔强',
    referenceImage: 'legacy-reference',
    casting: {
      canonicalImage: 'canonical-reference',
      status: 'pack-approved',
      assessment: 'direct-lock',
      officialPack: {
        id: 'pack-1',
        status: 'approved',
        sourceImage: 'source-reference',
        turnaroundSheetImage: 'turnaround-sheet-reference',
        heroImage: 'hero-reference',
        turnaroundImage: 'turnaround-reference',
        fidelityChecklist: [],
        approvedAt: 1,
        version: 1,
      },
    },
    variations: [],
  } as any;

  assert.equal(isCharacterCastingLocked(character), true);
  assert.equal(getCharacterCanonicalImage(character), 'canonical-reference');
  assert.equal(getCharacterCastingStatusLabel(character), '官方定妆包已锁定');
});

test('character casting candidate sorting is deterministic', () => {
  const candidates = sortCharacterCastingRepairCandidates([
    { id: '3', imageUrl: 'c', label: '清洁标准图' },
    { id: '1', imageUrl: 'a', label: '最大保真' },
    { id: '2', imageUrl: 'b', label: '项目融合' },
  ] as any);

  assert.deepEqual(
    candidates.map((item) => item.label),
    ['最大保真', '项目融合', '清洁标准图']
  );
});

test('character card exposes separate standard upload and shape reference flows', () => {
  const source = read('components/StageAssets/CharacterCard.tsx');

  assert.match(source, /上传角色标准图/);
  assert.match(source, /上传外形参考/);
  assert.match(source, /官方定妆标准/);
  assert.match(source, /继续定妆/);
});

test('stage assets wires standard upload into casting flow and keeps shape reference separate', () => {
  const source = read('components/StageAssets/index.tsx');

  assert.match(source, /setCharacterCasting\(newData, charId/);
  assert.match(source, /sourceImage: base64/);
  assert.match(source, /officialPack/);
  assert.doesNotMatch(source, /referenceImage = canonicalImage/);
  assert.match(source, /setShapeReferenceImage\(newData, type, id, base64\)/);
});
