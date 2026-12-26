import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { StudioPersonDto } from './dto/studio-person.dto.js';

const pipe = new ValidationPipe({
  whitelist: true, transform: true, forbidNonWhitelisted: true,
});
const parse = (body: object): Promise<StudioPersonDto> =>
  pipe.transform(body, { type: 'body', metatype: StudioPersonDto });

const required = {
  firstName: 'Lea', lastName: 'Muster', email: 'lea@example.invalid',
  phone: '041 000 00 00', street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
};

describe('StudioPersonDto', () => {
  it('needs only the contact details', async () => {
    await expect(parse(required)).resolves.toMatchObject(required);
  });

  it.each(Object.keys(required))('requires %s', async key => {
    await expect(parse({ ...required, [key]: ' ' })).rejects.toThrow();
    await expect(parse({ ...required, [key]: undefined })).rejects.toThrow();
  });

  it.each(['756.9217.0769.85', '7569217076985'])(
    'stores the AHV number %s without dots', async ahvNumber => {
      expect((await parse({ ...required, ahvNumber })).ahvNumber)
        .toBe('7569217076985');
    },
  );

  it.each(['756.9217.0769.84', '7579217076985', '756', 7569217076985])(
    'rejects the AHV number %s', async ahvNumber => {
      await expect(parse({ ...required, ahvNumber })).rejects.toThrow();
    },
  );

  it('treats empty optional fields as not given', async () => {
    await expect(parse({
      ...required, remarks: ' ', ahvNumber: '', healthInsurer: '',
      insuranceNumber: null,
    })).resolves.toMatchObject({
      remarks: null, ahvNumber: null, healthInsurer: null, insuranceNumber: null,
    });
  });

  it('rejects fields that owners must not set', async () => {
    await expect(parse({ ...required, tenantId: 'x' })).rejects.toThrow();
  });
});
