import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';
function setup(opts: { authorized?: boolean; authorizationError?: boolean; adapterError?: boolean; completed?: boolean; completionError?: boolean } = {}) {
  const events: string[] = [];
  const row = { id:'job-b4', invitation_id:'inv-b4', delivery_type:'TENANT_INVITATION', recipient_email:'synthetic@example.invalid', ciphertext:'synthetic', iv:'iv', auth_tag:'tag', key_version:'test', attempts:0, expires_at:new Date(Date.now()+3600000), used_at:null, revoked_at:null };
  const managerQuery=vi.fn(async(sql:string)=>{
    if(sql.includes('SELECT o.id')) return [row];
    if(sql.includes('RETURNING id')) return [{id:row.id}];
    return [];
  });
  const databaseQuery=vi.fn(async(sql:string)=>sql.includes('AS allowed')?[{allowed:true}]:[]);
  const ds={transaction:vi.fn(async(cb:any)=>cb({query:managerQuery})),query:databaseQuery};
  const crypto={unseal:vi.fn(()=>{events.push('decrypt');return 'synthetic-token';})};
  const adapter={deliver:vi.fn(async()=>{events.push('deliver');if(opts.adapterError)throw Error('synthetic provider failure');})};
  const worker=new InvitationDeliveryWorker(ds as any,crypto as any,adapter);
  const authorize=vi.spyOn(worker as any,'authorizeDelivery').mockImplementation(async()=>{
    events.push('authorize');if(opts.authorizationError)throw Error('synthetic authorization failure');return opts.authorized!==false;
  });
  const complete=vi.spyOn(worker as any,'completeAuthorizedDelivery').mockImplementation(async()=>{
    events.push('complete');if(opts.completionError)throw Error('synthetic completion failure');return opts.completed!==false;
  });
  return {worker,events,authorize,complete,crypto,adapter,databaseQuery};
}
describe('B4-B.2 Worker Authorization Integration',()=>{
  it('B4-B01 authorizes before decrypting and delivering',async()=>{
    const x=setup();expect(await x.worker.processOne()).toBe('SENT');
    expect(x.events).toEqual(['authorize','decrypt','deliver','complete']);
    expect(x.authorize).toHaveBeenCalledWith('job-b4',1);
    expect(x.complete).toHaveBeenCalledWith('job-b4',1);
    expect(x.adapter.deliver).toHaveBeenCalledWith(expect.objectContaining({idempotencyKey:'job-b4',recipient:'synthetic@example.invalid'}));
  });
  it('B4-B02 rejects authorization without delivery',async()=>{
    const x=setup({authorized:false});expect(await x.worker.processOne()).toBe('CANCELLED');
    expect(x.events).toEqual(['authorize']);expect(x.crypto.unseal).not.toHaveBeenCalled();
    expect(x.adapter.deliver).not.toHaveBeenCalled();expect(x.complete).not.toHaveBeenCalled();
  });
  it('B4-B03 handles uncertain authorization without delivery',async()=>{
    const x=setup({authorizationError:true});expect(await x.worker.processOne()).toBe('REVIEW_REQUIRED');
    expect(x.events).toEqual(['authorize']);expect(x.adapter.deliver).not.toHaveBeenCalled();
  });
  it('B4-B04 does not retry after adapter failure',async()=>{
    const x=setup({adapterError:true});expect(await x.worker.processOne()).toBe('REVIEW_REQUIRED');
    expect(x.events).toEqual(['authorize','decrypt','deliver']);expect(x.complete).not.toHaveBeenCalled();
    expect(x.databaseQuery.mock.calls.some(call=>call[0].includes("status='FAILED'"))).toBe(false);
  });
  it('B4-B05 handles unsuccessful completion',async()=>{
    const x=setup({completed:false});expect(await x.worker.processOne()).toBe('REVIEW_REQUIRED');
    expect(x.events).toEqual(['authorize','decrypt','deliver','complete']);expect(x.adapter.deliver).toHaveBeenCalledOnce();
  });
  it('B4-B06 handles completion database failure',async()=>{
    const x=setup({completionError:true});expect(await x.worker.processOne()).toBe('REVIEW_REQUIRED');
    expect(x.events).toEqual(['authorize','decrypt','deliver','complete']);expect(x.adapter.deliver).toHaveBeenCalledOnce();
  });
});
