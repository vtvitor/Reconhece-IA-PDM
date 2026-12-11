import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validSubscription} from './web-push.mjs';
const auth=Buffer.alloc(16).toString('base64url'),p256dh=Buffer.concat([Buffer.from([4]),Buffer.alloc(64)]).toString('base64url');
test('validates push endpoint and keys',()=>{const s={endpoint:'https://fcm.googleapis.com/fcm/send/test',keys:{auth,p256dh}};assert.equal(validSubscription(s),true);for(const endpoint of ['http://fcm.googleapis.com/x','https://localhost/x','https://fcm.googleapis.com.evil.test/x','https://127.0.0.1/x','https://fcm.googleapis.com:444/x'])assert.equal(validSubscription({...s,endpoint}),false);assert.equal(validSubscription({...s,keys:{auth:'bad',p256dh}}),false)});
