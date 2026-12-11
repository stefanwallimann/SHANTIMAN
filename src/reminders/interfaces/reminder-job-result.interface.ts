export interface ReminderJobResult {

  processed: number;

  failed: number;

  notificationsCreated: number;

  durationMs: number;

  errors: {
    tenantId: string;
    message: string;
  }[];
}
