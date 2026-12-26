import { TenantRegistrationModule } from './tenant-registration/tenant-registration.module.js';
import { InvitationDeliveryOutbox } from './tenants/entities/invitation-delivery-outbox.entity.js';
import { TenantInvitation } from './tenants/entities/tenant-invitation.entity.js';
import { Course } from './courses/entities/course.entity.js';
import { Lesson } from './lessons/entities/lesson.entity.js';
import { CourseTrainer } from './courses/entities/course-trainer.entity.js';
import { CourseEnrollment } from './courses/entities/course-enrollment.entity.js';
import { LessonTrainer } from './lessons/entities/lesson-trainer.entity.js';
import { LessonCheckin } from './lessons/entities/lesson-checkin.entity.js';
import { LessonAttendance } from './lessons/entities/lesson-attendance.entity.js';
import { CoursesModule } from './courses/courses.module.js';
import { LessonsModule } from './lessons/lessons.module.js';
import { CourseMessagesModule } from './course-messages/course-messages.module.js';
import { CourseMessage } from './course-messages/entities/course-message.entity.js';
import { Module } from '@nestjs/common';

import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { User } from './users/entities/user.entity.js';
import { UserProfile } from './users/entities/user-profile.entity.js';
import { Address } from './users/entities/address.entity.js';

import { UserSecurity } from './auth/entities/user-security.entity.js';

import { Role } from './roles/entities/role.entity.js';
import { Permission } from './permissions/entities/permission.entity.js';

import { Tenant } from './tenants/entities/tenant.entity.js';
import { UserDetails } from './users/entities/user-details.entity.js';
import { StudioPerson } from './studio-members/entities/studio-person.entity.js';
import { TenantSettings } from './tenants/entities/tenant-settings.entity.js';
import { TenantLocation } from './tenants/entities/tenant-location.entity.js';
import { TenantStaff } from './tenants/entities/tenant-staff.entity.js';
import { TenantUser } from './tenants/entities/tenant-user.entity.js';
import { TenantUserRole } from './tenants/entities/tenant-user-role.entity.js';


import { MembershipProduct } from './memberships/entities/membership-product.entity.js';

import { Membership } from './memberships/entities/membership.entity.js';

import { MembershipTransaction } from './memberships/entities/membership-transaction.entity.js';


import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';

import { TenantsModule } from './tenants/tenants.module.js';

import { MembershipProductsModule } from './membership-products/membership-products.module.js';

import { MembershipsModule } from './memberships/memberships.module.js';

import { RemindersModule } from './reminders/reminders.module.js';
import { Notification } from './notifications/entities/notification.entity.js';


import { EmailVerification } from './email-verifications/entities/email-verification.entity.js';

import { PasswordReset } from './password-resets/entities/password-reset.entity.js';

import { AuditLog } from './audit/entities/audit-log.entity.js';

import { NotificationsModule } from './notifications/notifications.module.js';
import { MemberPortalModule } from './member-portal/member-portal.module.js';

import { RegistrationModule } from './registration/registration.module.js';
import { StudioDashboardModule } from './studio-dashboard/studio-dashboard.module.js';
import { StudioRegistrationModule } from './studio-registration/studio-registration.module.js';

import { EmailVerificationsModule } from './email-verifications/email-verifications.module.js';

import { PasswordResetsModule } from './password-resets/password-resets.module.js';

import { AuditModule } from './audit/audit.module.js';

import { GdprModule } from './gdpr/gdpr.module.js';

import { BillingModule } from './billing/billing.module.js';

import { StudioRolesModule }
  from './studio-roles/studio-roles.module.js';

import { StudioMembersModule } from './studio-members/studio-members.module.js';
import { StudiosModule } from './studios/studios.module.js';
import { DatabaseLogger } from './common/safe-logging.js';

@Module({
  imports: [
    StudioRolesModule,
    CoursesModule,
    StudiosModule,
    StudioMembersModule,
    LessonsModule,
    CourseMessagesModule,
    TenantRegistrationModule,

    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    TypeOrmModule.forRoot({
      type: 'postgres',

      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),

      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,

      database: process.env.DB_NAME,

      synchronize: false,

      // Values (email addresses, hashes) are logged only when switched on.
      logger: new DatabaseLogger(process.env.DB_LOG_QUERIES === 'true'),

      entities: [
        Course,
        Lesson,
        CourseTrainer,
        CourseEnrollment,
        CourseMessage,
        LessonTrainer,
    LessonCheckin,
    LessonAttendance,
        User,
        UserProfile,
        Address,

        UserSecurity,

        Role,
        Permission,

        Tenant,
        TenantSettings,
        TenantLocation,
        TenantStaff,
        TenantUser,
        TenantUserRole,
        UserDetails,
        StudioPerson,
        TenantInvitation,
        InvitationDeliveryOutbox,


        MembershipProduct,
        Membership,
        MembershipTransaction,

        Notification,
        EmailVerification,
        PasswordReset,
        AuditLog,
      ],
    }),

    UsersModule,
    AuthModule,
    TenantsModule,


    MembershipProductsModule,
    MembershipsModule,

    NotificationsModule,
    RemindersModule,
    RegistrationModule,
    StudioRegistrationModule,
    StudioDashboardModule,
    EmailVerificationsModule,
    PasswordResetsModule,
    AuditModule,
    GdprModule,
    BillingModule,
    MemberPortalModule,
  ],

  controllers: [AppController],

  providers: [AppService],
})
export class AppModule {}
