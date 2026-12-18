import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
export interface SealedInvitation { ciphertext:string; iv:string; authTag:string; keyVersion:string }
@Injectable()
export class InvitationCryptoService {
 private key(): Buffer {
   const hex=process.env.INVITATION_OUTBOX_KEY_HEX;
   if (!hex || !/^[a-fA-F0-9]{64}$/.test(hex)) throw new ServiceUnavailableException('Missing invitation encryption key');
   return Buffer.from(hex,'hex');
 }
 seal(token:string):SealedInvitation {
   if (!token || !token.trim()) throw new Error('Empty token');
   const keyVersion=process.env.INVITATION_OUTBOX_KEY_VERSION;
   if (!keyVersion || !/^[a-zA-Z0-9_-]{1,32}$/.test(keyVersion)) throw new ServiceUnavailableException('Missing key version');
   const iv=randomBytes(12);
   const cipher=createCipheriv('aes-256-gcm',this.key(),iv);
   const encrypted=Buffer.concat([cipher.update(token,'utf8'),cipher.final()]);
   return {ciphertext:encrypted.toString('base64'),iv:iv.toString('base64'),authTag:cipher.getAuthTag().toString('base64'),keyVersion};
 }
 /** Only future background worker may call this; never expose via HTTP. */
 unseal(value:SealedInvitation):string {
   if (value.keyVersion!==process.env.INVITATION_OUTBOX_KEY_VERSION) throw new Error('Key version mismatch');
   const iv=Buffer.from(value.iv,'base64');
   const tag=Buffer.from(value.authTag,'base64');
   if(iv.length!==12 || tag.length!==16) throw new Error('Invalid sealed payload');
   const decipher=createDecipheriv('aes-256-gcm',this.key(),iv);
   decipher.setAuthTag(tag);
   return Buffer.concat([decipher.update(Buffer.from(value.ciphertext,'base64')),decipher.final()]).toString('utf8');
 }
}
