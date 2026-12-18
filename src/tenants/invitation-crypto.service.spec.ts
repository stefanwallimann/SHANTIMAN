import { describe,expect,it,beforeEach,afterEach } from 'vitest';
import { InvitationCryptoService } from './invitation-crypto.service.js';
const originalKey=process.env.INVITATION_OUTBOX_KEY_HEX;
const originalVersion=process.env.INVITATION_OUTBOX_KEY_VERSION;
describe('shared invitation encryption',()=>{
 const svc=new InvitationCryptoService();
 beforeEach(()=>{process.env.INVITATION_OUTBOX_KEY_HEX='a'.repeat(64);process.env.INVITATION_OUTBOX_KEY_VERSION='v1';});
 afterEach(()=>{if(originalKey===undefined) delete process.env.INVITATION_OUTBOX_KEY_HEX;else process.env.INVITATION_OUTBOX_KEY_HEX=originalKey;
 if(originalVersion===undefined) delete process.env.INVITATION_OUTBOX_KEY_VERSION;else process.env.INVITATION_OUTBOX_KEY_VERSION=originalVersion;});
 it('round-trips without storing cleartext',()=>{const v=svc.seal('secret');expect(JSON.stringify(v)).not.toContain('secret');expect(svc.unseal(v)).toBe('secret');});
 it('uses unique IVs',()=>{expect(svc.seal('abc').iv).not.toBe(svc.seal('abc').iv);});
 it('detects tampering',()=>{const v=svc.seal('secret');const b=Buffer.from(v.ciphertext,'base64');b[0]^=1;expect(()=>svc.unseal({...v,ciphertext:b.toString('base64')})).toThrow();});
 it('rejects missing key',()=>{delete process.env.INVITATION_OUTBOX_KEY_HEX;expect(()=>svc.seal('secret')).toThrow();});
 it('rejects wrong key version',()=>{const v=svc.seal('secret');process.env.INVITATION_OUTBOX_KEY_VERSION='v2';expect(()=>svc.unseal(v)).toThrow();});
 it('rejects empty token',()=>{expect(()=>svc.seal(' ')).toThrow();});
});
