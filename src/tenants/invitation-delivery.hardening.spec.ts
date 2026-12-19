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
   if(sql.includes('RETURNING id')) return row ? [{id:row.id}] : [];
   if(sql.includes('AS allowed')) return [{allowed:true}];
   return [];
 });
 const databaseQuery=vi.fn(async (_sql:string,_params:any[]=[])=>{
   if (_sql.includes('AS allowed')) {
     return [{ allowed: true }];
   }
   return [];
 });
 const ds={transaction:vi.fn(async(cb:any)=>cb({query:managerQuery})),query:databaseQuery};
 const crypto={unseal:vi.fn(()=> 'test-token')};
 const adapter={deliver:vi.fn(async()=>{if(fail)throw Error('PRIVATE PROVIDER DETAIL');})};
 const worker=new InvitationDeliveryWorker(ds as any,crypto as any,adapter);
 const authorization=vi.spyOn(worker as any,'authorizeDelivery').mockResolvedValue(true);
 const completion=vi.spyOn(worker as any,'completeAuthorizedDelivery').mockResolvedValue(true);
 return {worker,managerQuery,databaseQuery,crypto,adapter,authorization,completion};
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
   expect(s.authorization).toHaveBeenCalledWith('job-1',3);
   expect(s.completion).toHaveBeenCalledWith('job-1',3);
   expect(s.adapter.deliver).toHaveBeenCalledOnce();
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
   expect(await s.worker.processOne()).toBe('REVIEW_REQUIRED');
   expect(s.authorization).toHaveBeenCalledWith('job-1',3);
   expect(s.completion).not.toHaveBeenCalled();
   expect(s.adapter.deliver).toHaveBeenCalledOnce();
   expect(JSON.stringify(s.databaseQuery.mock.calls)).not.toContain('PRIVATE PROVIDER DETAIL');
 });
 it('does not decrypt an already used invitation',async()=>{
   const s=setup({...active(),used_at:new Date()});
   expect(await s.worker.processOne()).toBe('CANCELLED');
   expect(s.crypto.unseal).not.toHaveBeenCalled();
 });
});
