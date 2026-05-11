import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getApprovedCharacterActionAssetImages,
  getMissingActionAssetKeysForShot,
  inferShotActionAssetKeys,
} from '../services/characterActionAssetService.ts';

test('infers required action asset keys from shot action summary', () => {
  const shot = {
    id: 'shot-1',
    actionSummary: '小兽冲入浅溪，脚下一滑，狼狈扑腾后立刻叉腰逞强，随后抬脚朝桥走去。',
    cameraMovement: '低位跟拍',
  } as any;

  assert.deepEqual(inferShotActionAssetKeys(shot), ['run', 'slip', 'hands-on-hips', 'walk']);
});

test('returns only approved action asset images for required actions', () => {
  const character = {
    id: 'char-1',
    name: '小兽',
    actionAssets: [
      { id: 'a1', actionKey: 'run', label: '奔跑', imageUrl: 'run-img', status: 'approved', version: 1 },
      { id: 'a2', actionKey: 'slip', label: '滑倒', imageUrl: 'slip-img', status: 'review', version: 1 },
      { id: 'a3', actionKey: 'walk', label: '走路', imageUrl: '', status: 'approved', version: 1 },
    ],
  } as any;

  assert.deepEqual(getApprovedCharacterActionAssetImages(character, ['run', 'slip', 'walk']), ['run-img']);
});

test('reports missing required action assets per shot', () => {
  const shot = {
    id: 'shot-1',
    actionSummary: '小兽冲入浅溪，脚下一滑，随后叉腰。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
  } as any;
  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        actionAssets: [
          { id: 'a1', actionKey: 'run', label: '奔跑', imageUrl: 'run-img', status: 'approved', version: 1 },
        ],
      },
    ],
  } as any;

  assert.deepEqual(getMissingActionAssetKeysForShot(shot, scriptData), [
    {
      characterId: 'char-1',
      characterName: '小兽',
      missingActionKeys: ['slip', 'hands-on-hips'],
    },
  ]);
});
