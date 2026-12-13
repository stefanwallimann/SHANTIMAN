import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  AuditService,
} from './audit.service.js';

import {
  AuditLog,
} from './entities/audit-log.entity.js';

describe(
  'AuditService',
  () => {

    let service:
      AuditService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [
              AuditService,

              {
                provide:
                  getRepositoryToken(
                    AuditLog,
                  ),
                useValue: {},
              },
            ],
          }).compile();

        service =
          module.get(
            AuditService,
          );
      },
    );

    it(
      'should be defined',
      () => {

        expect(service)
          .toBeDefined();
      },
    );
  },
);
