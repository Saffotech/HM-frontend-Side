import assert from 'node:assert/strict';
import test from 'node:test';
import { setHospitalStorageScope } from '../../components/security/hospitalStorageScope.js';
import { hospitalQueryScope, queryKeys } from './queryKeys.js';

test('hospital data keys include the active tenant and user', () => {
  setHospitalStorageScope({ tenantId: 7, userId: 3 });
  const scope = hospitalQueryScope();
  assert.deepEqual(queryKeys.opd.dashboard.at(-1), scope);
  assert.deepEqual(queryKeys.ipd.beds({}).at(-1), scope);
  assert.deepEqual(queryKeys.nurse.myDuty.at(-1), scope);
  assert.deepEqual(queryKeys.admin.staff({ q: 'a' }).at(-1), scope);

  const first = queryKeys.opd.dashboard;
  setHospitalStorageScope({ tenantId: 8, userId: 3 });
  const second = queryKeys.opd.dashboard;
  assert.notDeepEqual(first, second);
  assert.equal(second.at(-1).tenantId, 8);

  setHospitalStorageScope({ tenantId: 7, userId: 3 });
  assert.deepEqual(queryKeys.opd.notifications, ['opd', 'notifications']);
  assert.deepEqual(queryKeys.patients.all, ['patients']);
  assert.equal(queryKeys.opd.notificationsList({}).at(-1).tenantId, 7);
});
