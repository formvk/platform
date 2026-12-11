import type { AdminSummary } from '@platform/types'

export const GET_ADMIN_SUMMARY = Symbol('GET_ADMIN_SUMMARY')

export type GetAdminSummary = () => Promise<AdminSummary>
