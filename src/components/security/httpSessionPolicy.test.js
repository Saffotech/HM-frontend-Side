import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isTemporaryTransportFailure,
  shouldKeepSessionAfterRefreshFailure,
} from './httpSessionPolicy.js';

test('network and timeout failures are temporary transport failures', () => {
  assert.equal(isTemporaryTransportFailure({ status: 0, code: 'network' }), true);
  assert.equal(isTemporaryTransportFailure({ status: 0, code: 'timeout', category: 'timeout' }), true);
  assert.equal(isTemporaryTransportFailure({ category: 'network' }), true);
});

test('terminal authentication failures are not transport failures', () => {
  assert.equal(isTemporaryTransportFailure({ status: 401, message: 'expired' }), false);
  assert.equal(isTemporaryTransportFailure({
    status: 403,
    detail: 'This hospital is inactive',
  }), false);
  assert.equal(isTemporaryTransportFailure({
    status: 403,
    detail: 'This account has been deactivated',
  }), false);
  assert.equal(isTemporaryTransportFailure({ code: 'invalid_tenant', status: 403 }), false);
  assert.equal(isTemporaryTransportFailure({ code: 'platform_realm', status: 403 }), false);
  assert.equal(isTemporaryTransportFailure({ code: 'session_superseded', status: 0 }), false);
});

test('a transport failure keeps the session only while the access token is valid', () => {
  const network = { status: 0, code: 'network' };
  assert.equal(shouldKeepSessionAfterRefreshFailure(network, true), true);
  assert.equal(shouldKeepSessionAfterRefreshFailure(network, false), false);
  assert.equal(shouldKeepSessionAfterRefreshFailure({ status: 401 }, true), false);
});
