import assert from 'node:assert/strict';
import test from 'node:test';
import { PROFILE_PHOTO_MAX_BYTES, rejectProfilePhoto } from './profilePhoto.js';

test('jpg, png, and webp files within 5 MB are accepted', () => {
  assert.equal(rejectProfilePhoto({ type: 'image/jpeg', name: 'a.jpg', size: 100 }), null);
  assert.equal(rejectProfilePhoto({ type: 'image/png', name: 'a.png', size: 100 }), null);
  assert.equal(rejectProfilePhoto({ type: 'image/webp', name: 'a.webp', size: PROFILE_PHOTO_MAX_BYTES }), null);
});

test('a missing mime type can still match the file name', () => {
  assert.equal(rejectProfilePhoto({ type: '', name: 'photo.JPEG', size: 10 }), null);
  assert.equal(
    rejectProfilePhoto({ type: '', name: 'photo.jpeg', size: 10 }, { allowNameFallback: false }),
    'Use a JPG, PNG, or WebP image',
  );
});

test('admin keeps its own type message and does not use the file name', () => {
  assert.equal(
    rejectProfilePhoto(
      { type: 'image/gif', name: 'photo.jpg', size: 10 },
      { allowNameFallback: false, typeMessage: 'Only JPG, PNG, or WEBP images are allowed' },
    ),
    'Only JPG, PNG, or WEBP images are allowed',
  );
});

test('oversized images keep the existing size message', () => {
  assert.equal(
    rejectProfilePhoto({ type: 'image/png', name: 'a.png', size: PROFILE_PHOTO_MAX_BYTES + 1 }),
    'Image must be 5 MB or smaller',
  );
});
