import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';

const active = () => ({
 id:'job-1',invitation_id:'inv-1',delivery_type:'TENANT_INVITATION',
 recipient_email:'test@example.invalid',ciphertext:'encrypted',iv:'nonce',
 auth_tag:'tag',key_version:'v1',attempts:0,
 expires_at:new Date(Date.now()+3600000),used_at:null,revoked_at:null,
});
function setup(row: any = active(), fail=false) {
 const managerQuery=vi.fn(async (sql:string,params:any[]=[]) => {
   if(sql.includes('SELECT o.id')) return row ? [row] : [];
   return [];
 });
 const databaseQuery=vi.fn(async (_sql:string,_params:any[]=[])=>[]);
 const ds={transaction:vi.fn(async(cb:any)=>cb({query:managerQuery})),query:databaseQuery};
 const crypto={unseal:vi.fn(()=> 'test-token')};
 const adapter={deliver:vi.fn(async()=>{if(fail)throw Error('PRIVATE PROVIDER DETAIL');})};
 return {worker:new InvitationDeliveryWorker(ds as any,crypto as any,adapter),managerQuery,databaseQuery,crypto,adapter};
}
describe('Invitation worker crash and concurrency hardening',()=>{
 it('claims abandoned PROCESSING work after bounded lease',async()=>{
   const s=setup({...active(),attempts:1});
   expect(await s.worker.processOne()).toBe('SENT');
   const claim=s.managerQuery.mock.calls[0];
   expect(claim[0]).toContain("o.status = 'PROCESSING'");
   expect(claim[0]).toContain('SKIP LOCKED');
   expect(claim[1]).toEqual([900,5]);
 });
 it('fences completion using the claim attempt',async()=>{
   const s=setup({...active(),attempts:2});
   expect(await s.worker.processOne()).toBe('SENT');
   expect(s.databaseQuery.mock.calls[0][0]).toContain("attempts=$4 AND status='PROCESSING'");
   expect(s.databaseQuery.mock.calls[0][1]).toEqual(['job-1','SENT',120,3]);
 });
 it('limits claims to five attempts',async()=>{
   const s=setup();await s.worker.processOne();
   expect(s.managerQuery.mock.calls[0][0]).toContain('o.attempts < $2');
 });
 it('blocks MEMBER delivery until validated member workflow exists',async()=>{
   const s=setup({...active(),delivery_type:'MEMBER_INVITATION'});
   expect(await s.worker.processOne()).toBe('CANCELLED');
   expect(s.adapter.deliver).not.toHaveBeenCalled();
   expect(s.crypto.unseal).not.toHaveBeenCalled();
 });
 it('does not store private adapter errors and uses backoff',async()=>{
   const s=setup({...active(),attempts:2},true);
   expect(await s.worker.processOne()).toBe('RETRY');
   const args=s.databaseQuery.mock.calls[0][1];
   expect(args).toEqual(['job-1','FAILED',120,3]);
   expect(JSON.stringify(args)).not.toContain('PRIVATE PROVIDER DETAIL');
 });
 it('does not decrypt an already used invitation',async()=>{
   const s=setup({...active(),used_at:new Date()});
   expect(await s.worker.processOne()).toBe('CANCELLED');
   expect(s.crypto.unseal).not.toHaveBeenCalled();
 });
});
