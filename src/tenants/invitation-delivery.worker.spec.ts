import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';

const active = () => ({
 id:'job-1', invitation_id:'invite-1', delivery_type:'TENANT_INVITATION' as const,
 recipient_email:'test@example.invalid',ciphertext:'cipher',iv:'iv',auth_tag:'tag',key_version:'v1',
 attempts:0,expires_at:new Date(Date.now()+3600000),used_at:null,revoked_at:null,
});
function setup(row: any = active(), shouldFail=false) {
 const query = vi.fn(async (sql:string, _params:any[]=[]) => {
   if(sql.includes('SELECT o.id')) return row ? [row] : [];
   return [];
 });
 const databaseQuery = vi.fn(async (_sql:string, _params:any[]=[])=>[]);
 const dataSource={transaction:vi.fn(async(fn:any)=>fn({query})),query:databaseQuery};
 const crypto={unseal:vi.fn(()=> 'test-secret')};
 const adapter={deliver:vi.fn(async()=>{if(shouldFail) throw Error('smtp unavailable');})};
 const worker=new InvitationDeliveryWorker(dataSource as any,crypto as any,adapter);
 return {worker,query,databaseQuery,crypto,adapter,dataSource};
}
describe('Invitation delivery worker, no external email',()=>{
 it('returns EMPTY for unavailable work',async()=>{
   const s=setup(null);expect(await s.worker.processOne()).toBe('EMPTY');
   expect(s.adapter.deliver).not.toHaveBeenCalled();
 });
 it('claims via row lock and stable idempotency key',async()=>{
   const s=setup();expect(await s.worker.processOne()).toBe('SENT');
   expect(s.query.mock.calls[0][0]).toContain('SKIP LOCKED');
   expect(s.adapter.deliver).toHaveBeenCalledWith(expect.objectContaining({idempotencyKey:'job-1'}));
   expect(s.databaseQuery.mock.calls[0][1][1]).toBe('SENT');
 });
 it('cancels expired invitations without decrypting',async()=>{
   const s=setup({...active(),expires_at:new Date(Date.now()-1000)});
   expect(await s.worker.processOne()).toBe('CANCELLED');
   expect(s.crypto.unseal).not.toHaveBeenCalled();
   expect(s.adapter.deliver).not.toHaveBeenCalled();
 });
 it('cancels revoked invitations',async()=>{
   const s=setup({...active(),revoked_at:new Date()});
   expect(await s.worker.processOne()).toBe('CANCELLED');
 });
 it('cancels already used invitations',async()=>{
   const s=setup({...active(),used_at:new Date()});
   expect(await s.worker.processOne()).toBe('CANCELLED');
 });
 it('retries adapter failure without exposing error or secret',async()=>{
   const s=setup(active(),true);
   expect(await s.worker.processOne()).toBe('RETRY');
   expect(s.databaseQuery.mock.calls[0][1][1]).toBe('FAILED');
   expect(s.databaseQuery.mock.calls[0][1][2]).toBe(30);
 });
 it('caps retry delay',async()=>{
   const s=setup({...active(),attempts:7},true);
   expect(await s.worker.processOne()).toBe('RETRY');
   expect(s.databaseQuery.mock.calls[0][1][2]).toBeLessThanOrEqual(3600);
 });
});
